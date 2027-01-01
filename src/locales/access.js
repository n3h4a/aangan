// The standalone sign-in page runs before React starts. Each pair is English, then Hindi.
const accessCopy = {
  existingAccount: ["Existing account", "मौजूदा खाता"],
  jump: ["Sign in", "साइन इन"],
  languageCode: ["en", "hi"],
  languageToggle: ["हिन्दी", "English"],
  signIn: ["Sign in", "साइन इन करें"],
  signInLabel: ["Family sign in", "साइन इन लिंक"],
  journal: ["A family journal", "परिवार की डायरी"],
  guide: ["A day in Aangan", "आँगन में एक दिन"],
  titleEnd: ["a little closer.", "थोड़ा और पास।"],
  titleStart: ["Home, ", "घर, "],
  promise: [
    "Read Ma’s morning note, plan a call and share the errands that keep home running, even from another city.",
    "माँ का संदेश पढ़ें, बात करने का समय तय करें और अलग-अलग शहरों में रहकर भी घर के काम बाँटें।",
  ],
  familyDemo: ["Try the family demo", "परिवार का डेमो देखें"],
  parentDemo: ["Try as Ma", "माँ बनकर देखें"],
  sample: [
    "No sign-in needed for the demo · Fictional family",
    "डेमो में साइन इन की ज़रूरत नहीं · काल्पनिक परिवार",
  ],
  access: ["Household access", "परिवार का खाता"],
  welcome: ["Welcome back", "स्वागत है"],
  invitation: [
    "Sign in to review your invitation. You decide whether to join.",
    "निमंत्रण देखने के लिए साइन इन करें। जुड़ने का फ़ैसला आपका है।",
  ],
  signInPrompt: [
    "Sign in with your family account.",
    "अपने परिवार के खाते से साइन इन करें।",
  ],
  email: ["Email", "ईमेल"],
  password: ["Password", "पासवर्ड"],
  show: ["Show", "दिखाएँ"],
  hide: ["Hide", "छिपाएँ"],
  signup: ["Create account", "खाता बनाएँ"],
  startHome: ["A place for your family", "आपके परिवार की अपनी जगह"],
  signupHint: [
    "Start with your own account. You can name your home or accept an invitation next.",
    "पहले अपना खाता बनाएँ। फिर घर का नाम रखें या निमंत्रण स्वीकार करें।",
  ],
  recover: ["Forgot password?", "पासवर्ड भूल गए?"],
  sendLink: ["Send reset link", "लिंक भेजें"],
  recoverHint: [
    "Enter your account email. Open the link in this browser on this device.",
    "अपने खाते का ईमेल लिखें। लिंक इसी डिवाइस के इसी ब्राउज़र में खोलें।",
  ],
  newPassword: ["Choose a new password", "नया पासवर्ड चुनें"],
  savePassword: ["Save password", "पासवर्ड बदलें"],
  newPasswordHint: [
    "Choose a fresh password with 10–128 characters.",
    "10 से 128 अक्षरों का नया पासवर्ड चुनें।",
  ],
  resetDone: [
    "Password updated. Sign in with your new password.",
    "पासवर्ड बदल गया है। नए पासवर्ड से साइन इन करें।",
  ],
  backLogin: ["Back to sign in", "साइन इन पर वापस जाएँ"],
  emailSent: [
    "If this email is eligible, check your inbox and spam folder. Open the link in this browser on this device.",
    "अगर ईमेल मान्य है तो इनबॉक्स और स्पैम देखें। लिंक इसी ब्राउज़र में खोलें।",
  ],
  closed: [
    "New accounts are paused for this preview. Existing members can still sign in.",
    "अभी नए खाते नहीं बन सकते। मौजूदा सदस्य साइन इन कर सकते हैं।",
  ],
  confirmFirst: [
    "Confirm your email before signing in.",
    "पहले अपना ईमेल सत्यापित करें।",
  ],
  slowDown: [
    "Too many attempts. Wait a little before trying again.",
    "कुछ देर बाद फिर कोशिश करें।",
  ],
  providerUnavailable: [
    "This service is unavailable right now. Please try later.",
    "अभी यह सुविधा उपलब्ध नहीं है। बाद में कोशिश करें।",
  ],
  cannotRegister: [
    "Couldn’t create this account. Check the email and password or try signing in.",
    "खाता नहीं बन सका। ईमेल और पासवर्ड जाँचें या साइन इन करें।",
  ],
  invalidLink: [
    "This link or code didn’t work. Use the original browser or request a new one.",
    "लिंक या कोड काम नहीं किया। पहले वाला ब्राउज़र इस्तेमाल करें या नया कोड माँगें।",
  ],
  expired: ["Session expired. Please sign in again.", "फिर से साइन इन करें।"],
  tryCall: [
    "Practise a family call without an account",
    "बिना खाते के फ़ोन का समय तय करना सीखें",
  ],
  previewMail: [
    "Only project team addresses can receive confirmation and password reset emails in this preview. Use fictional details.",
    "अभी खाता पक्का करने और पासवर्ड बदलने के ईमेल सिर्फ़ प्रोजेक्ट टीम को मिलते हैं। काल्पनिक जानकारी ही भरें।",
  ],
  privacy: [
    "Preview email goes only to project team addresses. For other families, try the demo above. Use fictional household details.",
    "अभी ईमेल सिर्फ़ प्रोजेक्ट टीम को मिलते हैं। बाकी परिवार ऊपर डेमो आज़माएँ। काल्पनिक जानकारी ही भरें।",
  ],
  phone: ["Continue with phone", "फ़ोन से आगे बढ़ें"],
  phoneLabel: ["Mobile number", "मोबाइल नंबर"],
  phoneHint: [
    "Use the country code, for example +91 for India.",
    "देश का कोड लिखें, जैसे भारत के लिए +91।",
  ],
  sendCode: ["Send code", "कोड भेजें"],
  code: ["One-time code", "एक बार का कोड"],
  smsHint: ["Enter the code sent to your phone.", "फ़ोन पर आया कोड लिखें।"],
  verify: ["Verify code", "कोड जाँचें"],
  factorRequired: [
    "Enter the six-digit code from your authenticator app.",
    "अपने ऑथेंटिकेटर ऐप का छह अंकों का कोड लिखें।",
  ],
  google: ["Continue with Google", "Google से आगे बढ़ें"],
  working: ["Please wait…", "कृपया रुकें…"],
  footer: [
    "Private preview · Use fictional information only",
    "परीक्षण के लिए केवल काल्पनिक जानकारी इस्तेमाल करें",
  ],
  example0845: [
    "Ma leaves a note after her morning chai.",
    "सुबह की चाय के बाद माँ संदेश लिखती हैं।",
  ],
  example1100: [
    "Anaya takes care of the pharmacy run.",
    "अनाया दवाइयाँ लाने की ज़िम्मेदारी लेती है।",
  ],
  example1900: [
    "Kabir picks up the evening call when Anaya works late.",
    "अनाया को देर हुई तो कबीर शाम को माँ से बात करता है।",
  ],
  badLogin: ["Check your sign-in details.", "ईमेल और पासवर्ड जाँचें।"],
  signingIn: ["Signing in…", "साइन इन हो रहा है…"],
  connection: [
    "Check your connection and try again.",
    "इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।",
  ],
};
