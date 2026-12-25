import type { VoiceLang } from '../services/voiceService';

export interface BilingualMessage {
  en: string;
  te: string;
}

export const ROUTE_VOICE_MESSAGES: Record<string, BilingualMessage> = {
  '/citizen/dashboard': {
    en: 'Citizen Dashboard. View your village water status, important alerts, and latest updates.',
    te: 'పౌర డ్యాష్‌బోర్డ్. మీ గ్రామ నీటి స్థితి, ముఖ్యమైన హెచ్చరికలు మరియు తాజా సమాచారం ఇక్కడ చూడవచ్చు.',
  },
  '/citizen/agri': {
    en: 'Smart Agriculture. Enter your village to see available water, best suitable crops, and clear reasons why.',
    te: 'స్మార్ట్ వ్యవసాయం. మీ గ్రామం పేరు నమోదు చేసి నీటి లభ్యత, అనువైన పంటలు మరియు కారణాలు తెలుసుకోండి.',
  },
  '/citizen/water': {
    en: 'Water and Groundwater Summary. View simple charts explaining tank water, rainfall, and groundwater levels.',
    te: 'నీరు మరియు భూగర్భ జలాల వివరాలు. చెరువులు, వర్షపాతం మరియు భూగర్భ జల మట్టాలను సులభంగా అర్థం చేసుకోండి.',
  },
  '/citizen/complaints': {
    en: 'Water Complaints. Submit a new complaint, track your complaint status, and confirm whether your problem was solved.',
    te: 'నీటి ఫిర్యాదులు. కొత్త ఫిర్యాదు నమోదు చేయండి, స్థితిని పరిశీలించండి మరియు సమస్య పరిష్కారమైందో లేదో నిర్ధారించండి.',
  },
  '/citizen/assistant': {
    en: 'Telugu Assistant. Ask questions about village water, crops, or complaints in Telugu or English.',
    te: 'తెలుగు సహాయకుడు. గ్రామ నీరు, పంటలు లేదా ఫిర్యాదుల గురించి తెలుగు లేదా ఇంగ్లీష్‌లో అడగండి.',
  },
  '/citizen/profile': {
    en: 'Profile and Settings. Sign in, choose your village, change language between English and Telugu, and manage preferences.',
    te: 'ప్రొఫైల్ మరియు సెట్టింగ్స్. లాగిన్ చేయండి, మీ గ్రామాన్ని ఎంచుకోండి, ఇంగ్లీష్ లేదా తెలుగు భాషను మార్చండి.',
  },
  '/officer/dashboard': {
    en: 'Officer Command Overview. Monitor active datasets, complaints, groundwater depth, and cross-module water intelligence.',
    te: 'అధికారి డ్యాష్‌బోర్డ్. డేటా సిద్ధత, ఫిర్యాదులు, భూగర్భ జల మట్టాలు మరియు సమీకృత నీటి వివరాలను పరిశీలించండి.',
  },
  '/officer/aquawater': {
    en: 'AquaWater. View water scarcity outlook, possible solutions, reservoir status, irrigation projects, and press Synchronise to refresh.',
    te: 'ఆక్వావాటర్. నీటి కొరత అంచనా, పరిష్కార మార్గాలు, జలాశయాల స్థితి మరియు నీటిపారుదల ప్రాజెక్టుల వివరాలు ఇక్కడ ఉన్నాయి.',
  },
  '/officer/aquaground': {
    en: 'AquaGround. Check groundwater availability prediction, monitoring wells map, and use AquaLocate to touch any spot on the map.',
    te: 'ఆక్వాగ్రౌండ్. భూగర్భ జలాల లభ్యత అంచనా, బావుల మ్యాప్ మరియు ఆక్వాలొకేట్ గ్రిడ్ మ్యాప్ ఇక్కడ చూడండి.',
  },
  '/officer/aquaagri': {
    en: 'AquaAgri. Review district-wise recommended crops, root-zone soil moisture, market prices, and irrigation sources.',
    te: 'ఆక్వాఅగ్రి. ప్రతి జిల్లాకు అనువైన పంటలు, నేల తేమ, మార్కెట్ ధరలు మరియు నీటిపారుదల వనరుల వివరాలు ఇక్కడ ఉన్నాయి.',
  },
  '/officer/complaints': {
    en: 'Complaint Management. Review citizen complaints, assign officers, submit action taken for citizen confirmation, and escalate overdue issues.',
    te: 'ఫిర్యాదుల నిర్వహణ. ఫిర్యాదులను పరిశీలించి, అధికారులను నియమించి, తీసుకున్న చర్యను నమోదు చేయండి మరియు ఆలస్యమైన వాటిని ఎస్కలేట్ చేయండి.',
  },
  '/officer/data': {
    en: 'Data Management. Inspect available datasets, 26-district coverage, run history, and trigger live synchronisation.',
    te: 'డేటా నిర్వహణ. అందుబాటులో ఉన్న డేటా, 26 జిల్లాల కవరేజీ, సింక్ చరిత్ర మరియు లైవ్ సింక్రొనైజేషన్ ఇక్కడ నిర్వహించండి.',
  },
  '/officer/settings': {
    en: 'Settings and Administration. Configure system settings, user access, and platform preferences.',
    te: 'సెట్టింగ్స్ మరియు నిర్వహణ. సిస్టమ్ సెట్టింగ్స్, వినియోగదారు అనుమతులు మరియు ప్లాట్‌ఫారమ్ ప్రాధాన్యతలను మార్చండి.',
  },
};

export const ACTION_VOICE_MESSAGES: Record<string, BilingualMessage> = {
  portal_citizen: {
    en: 'Switched to Citizen Portal.',
    te: 'పౌర పోర్టల్‌కు మారారు.',
  },
  portal_officer: {
    en: 'Switched to Officer Portal.',
    te: 'అధికారి పోర్టల్‌కు మారారు.',
  },
  lang_en: {
    en: 'Language switched to English. Voice guidance will speak in English.',
    te: 'Language switched to English. Voice guidance will speak in English.',
  },
  lang_te: {
    en: 'భాష తెలుగులోకి మార్చబడింది. వాయిస్ గైడెన్స్ తెలుగులో వినిపిస్తుంది.',
    te: 'భాష తెలుగులోకి మార్చబడింది. వాయిస్ గైడెన్స్ తెలుగులో వినిపిస్తుంది.',
  },
  voice_on: {
    en: 'Voice guidance turned on.',
    te: 'వాయిస్ గైడెన్స్ ఆన్ చేయబడింది.',
  },
  voice_unmuted: {
    en: 'Voice guidance unmuted.',
    te: 'వాయిస్ గైడెన్స్ మ్యూట్ తీసివేయబడింది.',
  },
  sync_started: {
    en: 'Synchronisation started. Refreshing latest available data.',
    te: 'సింక్రొనైజేషన్ ప్రారంభమైంది. తాజా డేటాను అప్‌డేట్ చేస్తున్నాము.',
  },
  sync_success: {
    en: 'Synchronisation completed successfully.',
    te: 'సింక్రొనైజేషన్ విజయవంతంగా పూర్తయింది.',
  },
  sync_failed: {
    en: 'Synchronisation could not reach the live source. Existing saved records are still shown.',
    te: 'లైవ్ డేటా అందుబాటులో లేదు. ప్రస్తుతం సేవ్ చేయబడిన పాత డేటా చూపబడుతోంది.',
  },
  complaint_submitted: {
    en: 'Complaint submitted successfully. Initial status is Received.',
    te: 'ఫిర్యాదు విజయవంతంగా నమోదైంది. ప్రస్తుత స్థితి స్వీకరించబడింది.',
  },
  complaint_resolved: {
    en: 'Thank you. Your complaint is now marked as Resolved.',
    te: 'ధన్యవాదాలు. మీ ఫిర్యాదు పరిష్కరించబడినట్లు గుర్తించబడింది.',
  },
  complaint_reopened: {
    en: 'Complaint has been reopened and sent back to the officer.',
    te: 'ఫిర్యాదు మళ్లీ తెరవబడి అధికారికి పంపబడింది.',
  },
  install_open: {
    en: 'Open your browser menu and choose Install App or Add to Home Screen to install AquaSentry AI.',
    te: 'ఆక్వాసెంట్రీ AI ను ఇన్‌స్టాల్ చేయడానికి మీ బ్రౌజర్ మెనూలో ఇన్‌స్టాల్ యాప్ లేదా యాడ్ టు హోమ్ స్క్రీన్ ఎంచుకోండి.',
  },
  theme_toggled: {
    en: 'Display theme updated.',
    te: 'స్క్రీన్ థీమ్ మార్చబడింది.',
  },
  form_error: {
    en: 'Please check the required fields and try again.',
    te: 'దయచేసి అవసరమైన వివరాలను సరిగ్గా నమోదు చేసి మళ్లీ ప్రయత్నించండి.',
  },
};

export function pickVoiceMessage(msg: BilingualMessage | undefined, lang: VoiceLang): string {
  if (!msg) return '';
  return lang === 'te' ? msg.te : msg.en;
}
