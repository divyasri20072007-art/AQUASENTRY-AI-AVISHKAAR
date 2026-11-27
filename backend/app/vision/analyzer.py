"""AquaVision: Technically honest image-based water resource analyzer.

Uses a transparent OpenCV + Pillow color/texture/contour image-processing baseline.
Explicitly avoids claiming:
- Total underground groundwater reserves from an open-well photo
- Exact water depth or tank volume without calibration/dimensions
- Village-wide water shortage or future shortage predictions from a single photo
"""

from datetime import date
import io
import math
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.config import get_settings
from app.models.entities import ImageAnalysisResult, UploadedImage

settings = get_settings()

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png"}
METHOD_LABEL = "OpenCV HSV/Texture Water-Region Baseline (Non-ML Heuristic)"


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails type, size, or integrity validation."""


def validate_and_load_image(
    filename: str,
    content_type: Optional[str],
    raw_bytes: bytes,
) -> Dict[str, Any]:
    """Validate file extension, size, magic bytes, and Pillow decoding."""
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ImageValidationError("Only JPG, JPEG, and PNG images are accepted.")

    if content_type and content_type.lower() not in ALLOWED_CONTENT_TYPES:
        raise ImageValidationError(f"Unsupported image MIME type '{content_type}'. Use JPG or PNG.")

    if not raw_bytes:
        raise ImageValidationError("Uploaded file is empty.")

    if len(raw_bytes) > settings.max_image_bytes:
        raise ImageValidationError(
            f"Image exceeds maximum allowed size of {settings.max_image_size_mb} MB."
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img_decoded:
            rgb_img = ImageOps.exif_transpose(img_decoded).convert("RGB")
            width, height = rgb_img.size
    except Exception as exc:
        raise ImageValidationError(f"Invalid or corrupted image file: {exc}") from exc

    if width < 120 or height < 120:
        raise ImageValidationError(
            f"Image resolution ({width}x{height}) is too small for reliable inspection (minimum 120x120 px)."
        )

    return {
        "ext": ext,
        "width": width,
        "height": height,
        "rgb_array": np.array(rgb_img),
    }


def _build_roi_mask(
    bgr: np.ndarray,
    resource_type: str,
) -> Dict[str, Any]:
    """Build region-of-interest mask tailored to open wells vs tanks/ponds."""
    h, w = bgr.shape[:2]
    roi = np.zeros((h, w), dtype=np.uint8)
    roi_note = "Full frame analyzed"
    circle_info = None

    if resource_type == "open_well":
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (9, 9), 2)
        min_dim = min(h, w)
        circles = cv2.HoughCircles(
            blurred,
            cv2.HOUGH_GRADIENT,
            dp=1.2,
            minDist=min_dim // 2,
            param1=100,
            param2=38,
            minRadius=int(min_dim * 0.18),
            maxRadius=int(min_dim * 0.48),
        )
        if circles is not None and len(circles[0]) > 0:
            cx, cy, r = circles[0][0]
            cx_i, cy_i, r_i = int(round(cx)), int(round(cy)), int(round(r * 0.88))
            cv2.circle(roi, (cx_i, cy_i), max(r_i, 10), 255, -1)
            circle_info = {"cx": cx_i, "cy": cy_i, "radius_px": r_i, "detected_by": "HoughCircle"}
            roi_note = "Circular open-well inner rim detected automatically."
        else:
            # Fallback to central ellipse ROI so surrounding ground isn't mistaken for water
            cv2.ellipse(
                roi,
                (w // 2, h // 2),
                (int(w * 0.34), int(h * 0.34)),
                0,
                0,
                360,
                255,
                -1,
            )
            roi_note = "Automatic circular rim unclear; used central well ROI fallback."
    elif resource_type == "water_tank":
        # Central 85% margin avoids outer sky/border artifacts
        x1, y1 = int(w * 0.08), int(h * 0.08)
        x2, y2 = int(w * 0.92), int(h * 0.92)
        cv2.rectangle(roi, (x1, y1), (x2, y2), 255, -1)
        roi_note = "Inner tank inspection zone analyzed (8% edge margin excluded)."
    else:
        # village_pond or small_reservoir
        x1, y1 = int(w * 0.05), int(h * 0.08)
        x2, y2 = int(w * 0.95), int(h * 0.95)
        cv2.rectangle(roi, (x1, y1), (x2, y2), 255, -1)
        roi_note = "Basin surface inspection zone analyzed."

    return {"roi_mask": roi, "roi_note": roi_note, "circle_info": circle_info}


def _detect_water_mask(bgr: np.ndarray, roi_mask: np.ndarray) -> np.ndarray:
    """Detect candidate water surface pixels using color + smoothness cues."""
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    # Local texture via gradient magnitude (calm water has low high-frequency texture)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = cv2.magnitude(gx, gy)
    smooth_mask = (grad_mag < 32.0).astype(np.uint8) * 255

    # 1. Blue / cyan / teal water
    blue_teal = cv2.inRange(hsv, np.array([78, 35, 35]), np.array([135, 255, 240]))
    # 2. Greenish / algae-tinted rural tank or pond water
    green_water = cv2.inRange(hsv, np.array([36, 38, 35]), np.array([77, 255, 215]))
    # 3. Dark calm shadow/deep water inside wells/tanks (requires low texture)
    dark_calm = cv2.inRange(hsv, np.array([0, 0, 10]), np.array([180, 65, 90]))
    dark_calm = cv2.bitwise_and(dark_calm, smooth_mask)

    combined = cv2.bitwise_or(blue_teal, green_water)
    combined = cv2.bitwise_or(combined, dark_calm)
    combined = cv2.bitwise_and(combined, roi_mask)

    # Morphological cleanup
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    combined = cv2.morphologyEx(combined, cv2.MORPH_OPEN, kernel)
    combined = cv2.morphologyEx(combined, cv2.MORPH_CLOSE, kernel)
    return combined


def analyze_water_image(
    filename: str,
    content_type: Optional[str],
    raw_bytes: bytes,
    resource_type: str,
    observation_date: date,
    resource_label: Optional[str] = None,
    tank_height_m: Optional[float] = None,
    tank_diameter_m: Optional[float] = None,
    reference_scale_pct: Optional[float] = None,
    field_measurement_value: Optional[float] = None,
    field_measurement_unit: Optional[str] = None,
) -> Dict[str, Any]:
    """Validate, process, annotate, and return technically honest water analysis."""
    validated = validate_and_load_image(filename, content_type, raw_bytes)
    rgb = validated["rgb_array"]
    bgr_orig = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

    # Resize large images for deterministic fast analysis while preserving original on disk
    max_side = 960
    h0, w0 = bgr_orig.shape[:2]
    scale = min(1.0, max_side / max(h0, w0))
    if scale < 1.0:
        bgr = cv2.resize(bgr_orig, (int(w0 * scale), int(h0 * scale)), interpolation=cv2.INTER_AREA)
    else:
        bgr = bgr_orig.copy()

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    overexposed_pct = float(np.mean(gray > 245) * 100.0)

    is_unsuitable = False
    unsuitable_reasons: List[str] = []
    if sharpness < 18.0:
        is_unsuitable = True
        unsuitable_reasons.append(f"Image is too blurry (Laplacian sharpness={sharpness:.1f} < 18.0).")
    if brightness < 20.0:
        is_unsuitable = True
        unsuitable_reasons.append(f"Image is severely underexposed/dark (mean brightness={brightness:.1f}/255).")
    if overexposed_pct > 45.0:
        is_unsuitable = True
        unsuitable_reasons.append(f"Excessive glare/overexposure ({overexposed_pct:.1f}% saturated pixels).")

    roi_result = _build_roi_mask(bgr, resource_type)
    roi_mask = roi_result["roi_mask"]
    roi_pixels = int(np.count_nonzero(roi_mask))
    water_mask = _detect_water_mask(bgr, roi_mask)
    water_pixels = int(np.count_nonzero(water_mask))

    coverage_pct = round((water_pixels / roi_pixels) * 100.0, 1) if roi_pixels > 0 else 0.0

    # Calibration check
    is_calibrated = False
    calibration_details: Dict[str, Any] = {}
    estimated_level_pct: Optional[float] = None
    estimated_volume_liters: Optional[float] = None

    if reference_scale_pct is not None and 0 < reference_scale_pct <= 100:
        is_calibrated = True
        calibration_details["reference_scale_pct"] = reference_scale_pct
    if tank_height_m and tank_diameter_m and tank_height_m > 0 and tank_diameter_m > 0:
        is_calibrated = True
        radius = tank_diameter_m / 2.0
        total_capacity_liters = round(math.pi * (radius ** 2) * tank_height_m * 1000.0, 1)
        calibration_details.update(
            {
                "tank_height_m": tank_height_m,
                "tank_diameter_m": tank_diameter_m,
                "computed_cylindrical_capacity_liters": total_capacity_liters,
            }
        )

    # Create annotated visual output
    annotated = bgr.copy()
    overlay = annotated.copy()
    overlay[water_mask > 0] = (230, 165, 30)  # Teal-blue highlight in BGR
    cv2.addWeighted(overlay, 0.42, annotated, 0.58, 0, annotated)

    contours, _ = cv2.findContours(water_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(annotated, contours, -1, (255, 220, 40), 2)
    if roi_result["circle_info"]:
        ci = roi_result["circle_info"]
        cv2.circle(annotated, (ci["cx"], ci["cy"]), ci["radius_px"], (60, 210, 120), 2)

    # Save original and annotated images safely
    upload_root = Path(settings.upload_dir)
    upload_root.mkdir(parents=True, exist_ok=True)
    file_token = uuid.uuid4().hex[:12]
    orig_filename = f"{file_token}{validated['ext']}"
    ann_filename = f"annotated_{file_token}.png"
    orig_path = upload_root / orig_filename
    ann_path = upload_root / ann_filename

    orig_path.write_bytes(raw_bytes)
    cv2.imwrite(str(ann_path), annotated)

    # Technical honesty rules for condition & confidence
    limitations: List[str] = [
        "Image analysis uses a transparent color/texture heuristic baseline, not a site-calibrated deep segmentation model.",
        "A photograph alone cannot predict future water shortage or prove a village-wide shortage.",
    ]
    if resource_type == "open_well":
        limitations.append(
            "An open-well photograph only reflects visible surface water inside the shaft; it CANNOT measure total underground aquifer reserves or groundwater depth without a rim-to-water reference scale."
        )
    elif resource_type == "water_tank":
        limitations.append(
            "Estimating actual tank water volume (liters) requires known tank geometry, dimensions, and depth/scale calibration."
        )
    else:
        limitations.append(
            "Surface area coverage in ponds/reservoirs does not directly equal stored volume without bathymetry."
        )

    if is_unsuitable:
        visible_condition = "Unsuitable / Unclear"
        confidence = "Low"
        visible_coverage_out: Optional[float] = None
        explanation = (
            "Image quality is insufficient for reliable water-region estimation: "
            + " ".join(unsuitable_reasons)
            + " No invented measurement is reported."
        )
    else:
        visible_coverage_out = coverage_pct
        if coverage_pct < 22.0:
            visible_condition = "Low"
        elif coverage_pct < 58.0:
            visible_condition = "Moderate"
        else:
            visible_condition = "High"

        # Confidence scoring
        if is_calibrated and sharpness >= 45.0 and 45.0 <= brightness <= 215.0 and (
            resource_type != "open_well" or roi_result["circle_info"] is not None
        ):
            confidence = "High"
        elif sharpness >= 28.0 and 30.0 <= brightness <= 225.0:
            confidence = "Medium"
        else:
            confidence = "Low"

        if is_calibrated:
            if reference_scale_pct is not None:
                estimated_level_pct = round(min(100.0, max(0.0, reference_scale_pct)), 1)
            else:
                estimated_level_pct = coverage_pct
            if "computed_cylindrical_capacity_liters" in calibration_details:
                estimated_volume_liters = round(
                    calibration_details["computed_cylindrical_capacity_liters"] * (estimated_level_pct / 100.0),
                    1,
                )
                calibration_details["estimated_volume_liters"] = estimated_volume_liters
            explanation = (
                f"Detected {visible_coverage_out:.1f}% visible water coverage inside the inspected {resource_type.replace('_', ' ')} zone "
                f"({roi_result['roi_note']}). Calibration inputs provided: estimated level {estimated_level_pct:.1f}%."
            )
        else:
            explanation = (
                f"Detected {visible_coverage_out:.1f}% visible water coverage inside the inspected {resource_type.replace('_', ' ')} zone "
                f"({roi_result['roi_note']}). Because no physical scale or tank dimensions were calibrated, exact depth/volume is not claimed."
            )

    if field_measurement_value is not None:
        explanation += f" Field measurement recorded for comparison: {field_measurement_value} {field_measurement_unit or 'units'}."

    return {
        "stored_filename": orig_filename,
        "stored_path": str(orig_path),
        "annotated_filename": ann_filename,
        "annotated_path": str(ann_path),
        "width_px": validated["width"],
        "height_px": validated["height"],
        "file_size_bytes": len(raw_bytes),
        "resource_type": resource_type,
        "resource_label": resource_label,
        "observation_date": observation_date.isoformat(),
        "visible_water_condition": visible_condition,
        "visible_water_coverage_pct": visible_coverage_out,
        "estimated_level_pct": estimated_level_pct,
        "estimated_volume_liters": estimated_volume_liters,
        "is_calibrated": is_calibrated,
        "calibration_details": calibration_details,
        "field_measurement_value": field_measurement_value,
        "field_measurement_unit": field_measurement_unit,
        "measurement_confidence": confidence,
        "method_label": METHOD_LABEL,
        "explanation": explanation,
        "limitations": limitations,
        "diagnostics": {
            "sharpness_laplacian": round(sharpness, 2),
            "mean_brightness": round(brightness, 2),
            "contrast_std": round(contrast, 2),
            "overexposed_pct": round(overexposed_pct, 2),
            "roi_pixels": roi_pixels,
            "water_pixels": water_pixels,
            "roi_note": roi_result["roi_note"],
            "is_unsuitable": is_unsuitable,
            "unsuitable_reasons": unsuitable_reasons,
        },
    }


def compare_vision_analyses(
    baseline: ImageAnalysisResult,
    followup: ImageAnalysisResult,
    baseline_img: UploadedImage,
    followup_img: UploadedImage,
) -> Dict[str, Any]:
    """Compare two stored AquaVision results across observation dates."""
    b_cov = baseline.visible_water_coverage_pct
    f_cov = followup.visible_water_coverage_pct
    cov_delta = round(f_cov - b_cov, 1) if (b_cov is not None and f_cov is not None) else None
    days_between = (followup.observation_date - baseline.observation_date).days

    if cov_delta is None:
        trend_summary = "Quantitative coverage delta unavailable because one or both images were unsuitable/unclear."
    elif cov_delta <= -8.0:
        trend_summary = f"Visible water coverage decreased by {abs(cov_delta):.1f} percentage points over {days_between} day(s)."
    elif cov_delta >= 8.0:
        trend_summary = f"Visible water coverage increased by {cov_delta:.1f} percentage points over {days_between} day(s)."
    else:
        trend_summary = f"Visible water coverage changed minimally ({cov_delta:+.1f} percentage points) over {days_between} day(s)."

    return {
        "baseline_id": baseline.id,
        "followup_id": followup.id,
        "resource_type_match": baseline.resource_type == followup.resource_type,
        "days_between_observations": days_between,
        "baseline": {
            "id": baseline.id,
            "observation_date": baseline.observation_date.isoformat(),
            "resource_type": baseline.resource_type,
            "condition": baseline.visible_water_condition,
            "coverage_pct": b_cov,
            "confidence": baseline.measurement_confidence,
            "annotated_url": f"/uploads/{Path(baseline_img.annotated_path).name}" if baseline_img.annotated_path else None,
        },
        "followup": {
            "id": followup.id,
            "observation_date": followup.observation_date.isoformat(),
            "resource_type": followup.resource_type,
            "condition": followup.visible_water_condition,
            "coverage_pct": f_cov,
            "confidence": followup.measurement_confidence,
            "annotated_url": f"/uploads/{Path(followup_img.annotated_path).name}" if followup_img.annotated_path else None,
        },
        "coverage_delta_pct": cov_delta,
        "trend_summary": trend_summary,
        "caveats": [
            "Differences in camera angle, shadow, surface reflection, or time of day can affect pixel-based water coverage.",
            "Compare field measurements when available before confirming physical volume changes.",
        ],
    }
