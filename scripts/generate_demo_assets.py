"""Generate clean synthetic sample images for AquaVision hackathon demonstration."""

from pathlib import Path
import cv2
import numpy as np

OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "sample_images"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def create_sample_tank_low():
    img = np.full((480, 640, 3), (198, 200, 204), dtype=np.uint8)
    # Concrete tank inner walls
    cv2.rectangle(img, (40, 30), (600, 450), (145, 148, 152), -1)
    # Low teal-blue water strip near bottom (~22% of interior)
    cv2.rectangle(img, (55, 345), (585, 435), (175, 130, 35), -1)
    # Subtle water ripples
    for y in range(358, 430, 14):
        cv2.line(img, (70, y), (570, y), (195, 155, 55), 2)
    cv2.putText(img, "SAMPLE DEMO TANK (LOW LEVEL)", (65, 65), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (50, 50, 55), 2)
    cv2.imwrite(str(OUT_DIR / "sample_tank_low.png"), img)


def create_sample_open_well_moderate():
    img = np.full((520, 520, 3), (110, 125, 118), dtype=np.uint8)
    # Outer concrete stone rim
    cv2.circle(img, (260, 260), 210, (165, 162, 158), -1)
    # Inner dry shaft wall
    cv2.circle(img, (260, 260), 165, (82, 85, 90), -1)
    # Moderate visible water surface inside shaft
    cv2.circle(img, (260, 260), 115, (145, 118, 40), -1)
    cv2.ellipse(img, (245, 240), (55, 20), 15, 0, 180, (185, 165, 90), 2)
    cv2.imwrite(str(OUT_DIR / "sample_open_well_moderate.png"), img)


if __name__ == "__main__":
    create_sample_tank_low()
    create_sample_open_well_moderate()
    print(f"Sample images written to {OUT_DIR}")
