export const languages = {
  en: "English",
  hi: "हिन्दी",
  mr: "मराठी",
  bn: "বাংলা",
};
export type Lang = keyof typeof languages;
export type Kind = "story" | "recipe";
export type IndexEntry = {
  id: string;
  by: string;
  version: number;
  kind: Kind;
  language: Lang;
  title: string;
  own: boolean;
  at: string;
  sample?: boolean;
};
export type PageEntry = IndexEntry & {
  body: string;
  ingredients: string;
  aside: string;
};
export function language(hi: boolean): Lang {
  const code = new URLSearchParams(location.search).get("bookLang");
  return code === "mr" || code === "bn" || code === "en" || code === "hi"
    ? code
    : hi
      ? "hi"
      : "en";
}
export const words = {
  resume: ["Resume draft", "अधूरा पन्ना खोलें", "मसुदा उघडा", "খসড়া খুলুন"],
  forget: ["Delete draft", "मसौदा मिटाएँ", "मसुदा मिटवा", "খসড়া মুছুন"],
  pause: [
    "Turn off autosave",
    "अपने आप सहेजना बंद करें",
    "आपोआप जतन बंद करा",
    "নিজে থেকে সংরক্ষণ বন্ধ করুন",
  ],
  enable: [
    "Turn on autosave",
    "अपने आप सहेजना शुरू करें",
    "आपोआप जतन सुरू करा",
    "নিজে থেকে সংরক্ষণ চালু করুন",
  ],
  later: ["Keep for later", "बाद के लिए रखें", "नंतर लिहा", "পরে লিখব"],
  tabHint: [
    "This tab keeps one draft for two hours after your last edit. Anyone using this tab could read it.",
    "इस टैब में आख़िरी बदलाव के बाद मसौदा दो घंटे रहता है। यह टैब खोलने वाला इसे पढ़ सकता है।",
    "या टॅबमध्ये शेवटच्या बदलानंतर मसुदा दोन तास राहतो. टॅब वापरणारे तो वाचू शकतात.",
    "শেষ পরিবর্তনের পর দুই ঘণ্টা এই ট্যাবে একটি খসড়া থাকে। যিনি ট্যাবটি খুলবেন তিনি পড়তে পারবেন।",
  ],
  draftTime: [
    "Draft saved in this tab",
    "इस टैब में सहेजा गया",
    "या टॅबमध्ये जतन केले",
    "এই ট্যাবে রাখা হয়েছে",
  ],
  unsafe: [
    "No recovery copy. Refreshing could lose your work.",
    "मसौदा सुरक्षित नहीं है। रिफ़्रेश करने पर लिखा हुआ मिट सकता है।",
    "मसुदा जतन केलेला नाही. रिफ्रेश केल्यावर मजकूर जाऊ शकतो.",
    "খসড়া রাখা যায়নি। রিফ্রেশ করলে লেখা হারিয়ে যেতে পারে।",
  ],
  clearHint: [
    "Resume or delete your draft before starting another page.",
    "नया पन्ना शुरू करने से पहले मसौदा खोलें या मिटाएँ।",
    "नवे पान सुरू करण्याआधी मसुदा उघडा किंवा मिटवा.",
    "নতুন পাতা শুরুর আগে খসড়া খুলুন বা মুছুন।",
  ],
  written: ["Written in", "लेख की भाषा", "लेखनाची भाषा", "লেখার ভাষা"],
  name: ["Family book", "परिवार की किताब", "घरची वही", "বাড়ির খাতা"],
  close: ["Close", "बंद करें", "बंद करा", "বন্ধ করুন"],
  language: ["Book language", "किताब की भाषा", "वहीची भाषा", "খাতার ভাষা"],
  subtitle: [
    "The things we tell each other over tea.",
    "चाय पर सुनाई जाने वाली अपनी बातें।",
    "चहासोबत रंगलेल्या आपल्या गप्पा.",
    "চায়ের আড্ডায় আমাদের গল্প।",
  ],
  demo: [
    "Demo · New pages disappear on reload. Use made-up details.",
    "डेमो · पेज फिर खोलने पर नए पन्ने मिट जाएँगे। काल्पनिक बातें लिखें।",
    "डेमो · पुन्हा उघडल्यावर नवी पाने मिटतील. काल्पनिक माहिती वापरा.",
    "ডেমো · আবার খুললে নতুন পাতা মুছে যাবে। কাল্পনিক তথ্য লিখুন।",
  ],
  newStory: ["Write a story", "कहानी लिखें", "गोष्ट लिहा", "গল্প লিখুন"],
  newRecipe: ["Add a recipe", "रेसिपी जोड़ें", "पाककृती लिहा", "রেসিপি লিখুন"],
  story: ["Story", "कहानी", "गोष्ट", "গল্প"],
  recipe: ["Recipe", "रेसिपी", "पाककृती", "রেসিপি"],
  all: ["All pages", "सभी पन्ने", "सर्व पाने", "সব পাতা"],
  search: [
    "Find a title or author",
    "शीर्षक या लेखक खोजें",
    "शीर्षक किंवा लेखक शोधा",
    "শিরোনাম বা লেখক খুঁজুন",
  ],
  sample: ["Example", "उदाहरण", "उदाहरण", "উদাহরণ"],
  empty: [
    "No pages here yet.",
    "यहाँ अभी कोई पन्ना नहीं है।",
    "अजून पाने नाहीत.",
    "এখনও পাতা নেই।",
  ],
  none: [
    "No match. Try another title.",
    "कोई मेल नहीं। दूसरा शीर्षक आज़माएँ।",
    "दुसरे शीर्षक शोधून पाहा.",
    "অন্য শিরোনাম খুঁজে দেখুন।",
  ],
  next: ["Another question", "दूसरा सवाल", "दुसरा प्रश्न", "অন্য প্রশ্ন"],
  title: ["Title", "शीर्षक", "शीर्षक", "শিরোনাম"],
  body: ["Your story", "आपकी कहानी", "तुमची गोष्ट", "আপনার গল্প"],
  ingredients: [
    "Ingredients · one per line",
    "सामग्री · हर पंक्ति में एक",
    "साहित्य · प्रत्येक ओळीवर एक",
    "উপকরণ · প্রতি লাইনে একটি",
  ],
  steps: [
    "Method · one step per line",
    "विधि · हर पंक्ति में एक कदम",
    "कृती · प्रत्येक ओळीवर एक पायरी",
    "প্রণালী · প্রতি লাইনে একটি ধাপ",
  ],
  note: [
    "A little detail to remember (optional)",
    "कोई छोटी सी बात जो याद रहे (वैकल्पिक)",
    "आठवणीतली एखादी गोष्ट (ऐच्छिक)",
    "মনে রাখার মতো ছোট্ট কথা (ঐচ্ছিক)",
  ],
  share: [
    "Share with family",
    "परिवार से साझा करें",
    "कुटुंबासोबत शेअर करा",
    "পরিবারের সঙ্গে ভাগ করুন",
  ],
  add: ["Add to demo", "डेमो में जोड़ें", "डेमोमध्ये जोडा", "ডেমোতে যোগ করুন"],
  agree: [
    "Everyone involved agrees to share this with current and future household members. They can keep copies. Leaving removes my pages.",
    "सभी की सहमति है कि घर के मौजूदा और नए सदस्य इसे पढ़ सकें और कॉपी रख सकें। घर छोड़ने पर मेरे पन्ने हटेंगे।",
    "आजचे आणि पुढे जोडले जाणारे सदस्य हे वाचू शकतात व प्रत ठेवू शकतात. याला सर्वांची संमती आहे. घर सोडल्यावर माझी पाने हटतील.",
    "সবার সম্মতি আছে। এখন ও পরে যাঁরা যোগ দেবেন তাঁরা পড়তে ও কপি রাখতে পারবেন। পরিবার ছাড়লে আমার পাতা মুছে যাবে।",
  ],
  try: [
    "Show this to the demo family in this tab.",
    "इस टैब में डेमो परिवार को दिखाएँ।",
    "या टॅबमध्ये डेमो कुटुंबाला दाखवा.",
    "এই ট্যাবে ডেমো পরিবারকে দেখান।",
  ],
  back: ["Back to book", "किताब पर लौटें", "वहीकडे परत", "খাতায় ফিরুন"],
  cancel: ["Cancel", "रद्द करें", "रद्द करा", "বাতিল করুন"],
  edit: ["Edit page", "पन्ना बदलें", "पान संपादित करा", "পাতা সম্পাদনা করুন"],
  remove: ["Remove page", "पन्ना हटाएँ", "पान काढा", "পাতা মুছুন"],
  confirm: [
    "Remove this page for everyone? Copies may remain.",
    "सबके लिए पन्ना हटाएँ? प्रतियाँ रह सकती हैं।",
    "सर्वांसाठी पान काढायचे? प्रती राहू शकतात.",
    "সবার জন্য পাতা মুছবেন? কপি থেকে যেতে পারে।",
  ],
  discard: [
    "Discard your unsaved changes?",
    "बिना सहेजे बदलाव हटाएँ?",
    "न जतन केलेले बदल रद्द करायचे?",
    "না রাখা পরিবর্তন মুছবেন?",
  ],
  keep: [
    "Make a keepsake",
    "यादगार प्रति बनाएँ",
    "आठवणीची प्रत बनवा",
    "স্মারক তৈরি করুন",
  ],
  for: [
    "Dedication · only on this copy",
    "किसके लिए · सिर्फ़ इस प्रति पर",
    "कोणासाठी · फक्त या प्रतीवर",
    "কার জন্য · শুধুই এই কপিতে",
  ],
  private: [
    "I have permission to print this page. Printed copies can’t be recalled.",
    "मुझे यह पन्ना छापने की अनुमति है। छपी प्रति वापस नहीं ली जा सकती।",
    "मला हे पान छापण्याची परवानगी आहे. छापलेली प्रत परत घेता येत नाही.",
    "এই পাতা ছাপার অনুমতি আছে। ছাপা কপি ফিরিয়ে নেওয়া যাবে না।",
  ],
  print: ["Print this page", "यह पन्ना छापें", "हे पान छापा", "এই পাতা ছাপুন"],
  ready: ["Ingredients", "सामग्री", "साहित्य", "উপকরণ"],
  cook: ["Cook along", "साथ-साथ बनाएँ", "चला बनवूया", "একসঙ্গে রান্না করি"],
  reset: ["Clear checks", "निशान मिटाएँ", "खुणा पुसा", "টিক মুছুন"],
  local: [
    "Checks stay on this screen only.",
    "निशान सिर्फ़ इस स्क्रीन पर हैं।",
    "खुणा फक्त या स्क्रीनवर राहतील.",
    "টিক শুধু এই স্ক্রিনে থাকবে।",
  ],
  refresh: ["Refresh", "ताज़ा करें", "पुन्हा पाहा", "আবার দেখুন"],
  busy: ["Opening the book…", "किताब खुल रही है…", "वही उघडत आहे…", "খাতা খুলছে…"],
  fail: [
    "Couldn’t confirm. Reconnect and refresh the book.",
    "पुष्टि नहीं हुई। इंटरनेट से जुड़कर किताब फिर खोलें।",
    "खात्री झाली नाही. इंटरनेट जोडून वही पुन्हा उघडा.",
    "নিশ্চিত করা গেল না। ইন্টারনেট সংযোগ দেখে খাতা আবার খুলুন।",
  ],
  changed: [
    "This page changed or was removed. Return to the book to see the latest version.",
    "पन्ना बदल गया या हट गया। नया रूप देखने के लिए किताब पर लौटें।",
    "पान बदलले किंवा हटवले गेले. वही पुन्हा पाहा.",
    "পাতা বদলেছে বা মুছে গেছে। খাতায় ফিরে দেখুন।",
  ],
  full: [
    "The book has 100 pages. Remove one of yours to make room.",
    "किताब में १०० पन्ने हैं। अपना कोई पुराना पन्ना हटाएँ।",
    "वहीत १०० पाने आहेत. तुमचे एखादे जुने पान काढा.",
    "খাতায় ১০০ পাতা আছে। নিজের একটি পুরোনো পাতা মুছুন।",
  ],
  original: [
    "Pages stay in the language they were written in.",
    "लिखे हुए पन्नों की भाषा नहीं बदलेगी।",
    "लिहिलेल्या पानांची भाषा बदलणार नाही.",
    "লেখার ভাষা বদলাবে না।",
  ],
  short: ["A question for today", "आज का सवाल", "आजचा प्रश्न", "আজকের প্রশ্ন"],
};
export type Label = keyof typeof words;
export const questions = [
  [
    "Who taught you to ride a bicycle, and where did you fall?",
    "साइकिल किसने सिखाई थी? पहली बार कहाँ गिरे थे?",
    "सायकल कोणी शिकवली? पहिल्यांदा कुठे पडलात?",
    "সাইকেল চালানো কে শিখিয়েছিল? প্রথম কোথায় পড়েছিলেন?",
  ],
  [
    "Which friend would you like to have tea with again?",
    "किस दोस्त के साथ फिर चाय पीना चाहेंगे?",
    "कोणत्या मित्रासोबत पुन्हा चहा घ्यावासा वाटतो?",
    "কোন বন্ধুর সঙ্গে আবার চা খেতে ইচ্ছে করে?",
  ],
  [
    "What did you buy with your first earnings?",
    "पहली कमाई से क्या खरीदा था?",
    "पहिल्या कमाईतून काय घेतलं होतं?",
    "প্রথম রোজগারে কী কিনেছিলেন?",
  ],
  [
    "What do you miss about the house you grew up in?",
    "बचपन के घर की कौन सी चीज़ याद आती है?",
    "लहानपणीच्या घरातली कोणती गोष्ट आठवते?",
    "ছোটবেলার বাড়ির কোন জিনিসটা মনে পড়ে?",
  ],
  [
    "Where did you go on your first solo trip?",
    "पहली बार अकेले कहाँ घूमने गए थे?",
    "पहिल्यांदा एकटे कुठे फिरायला गेलात?",
    "প্রথমবার একা কোথায় বেড়াতে গিয়েছিলেন?",
  ],
  [
    "When do you wish we called more often?",
    "कब मन करता है कि हम और फ़ोन करें?",
    "आम्ही अजून फोन करावा असं कधी वाटतं?",
    "কখন মনে হয় আমরা আরেকটু বেশি ফোন করলে ভালো হত?",
  ],
  [
    "Which kitchen sound means someone is home?",
    "रसोई की किस आवाज़ से लगता है कि घर में कोई है?",
    "स्वयंपाकघरातला कोणता आवाज घरची आठवण करून देतो?",
    "রান্নাঘরের কোন শব্দে বাড়ির কথা মনে পড়ে?",
  ],
];
export function examples(language: Lang, i: number): PageEntry[] {
  const base = {
    own: false,
    version: 1,
    sample: true,
    language,
    at: "",
    by: ["Ma", "माँ", "आई", "মা"][i],
    ingredients: "",
    aside: "",
  };
  return [
    {
      ...base,
      id: "tin",
      kind: "story",
      title: [
        "The blue biscuit tin",
        "नीला बिस्कुट का डिब्बा",
        "निळा बिस्किटांचा डबा",
        "নীল বিস্কুটের কৌটো",
      ][i],
      body: [
        "You could tell Dadu was home by the little click of the tin. Two biscuits on his saucer, one on mine.\n\nYears later I opened it in his old kitchen. Inside were all the postcards I’d sent him from college, in order.",
        "डिब्बे की खट से पता चल जाता था कि नाना आ गए। उनकी तश्तरी में दो बिस्कुट, मेरी में एक।\n\nबरसों बाद उनकी रसोई में वही डिब्बा खोला। कॉलेज से भेजे मेरे सारे पोस्टकार्ड उसमें तारीख़ के हिसाब से रखे थे।",
        "डब्याच्या आवाजावरून आजोबा आल्याचं कळायचं. त्यांच्या बशीत दोन बिस्किटं, माझ्या बशीत एक.\n\nखूप वर्षांनी त्यांच्या स्वयंपाकघरात तो डबा उघडला. कॉलेजमधून पाठवलेली माझी सगळी पोस्टकार्डं तारखेनुसार ठेवलेली होती.",
        "ঢাকনার শব্দেই বুঝতাম দাদু ফিরেছে। ওর প্লেটে দুটো বিস্কুট, আমার প্লেটে একটা।\n\nঅনেক বছর পর ওর রান্নাঘরে কৌটোটা খুললাম। কলেজ থেকে আমার পাঠানো সব পোস্টকার্ড তারিখ অনুযায়ী সাজানো।",
      ][i],
    },
    {
      ...base,
      id: "lime",
      kind: "recipe",
      title: [
        "Nani’s nimbu paani",
        "नानी का नींबू पानी",
        "आजीचं लिंबू सरबत",
        "দিদার লেবুর শরবত",
      ][i],
      ingredients: [
        "1 lime\n2 glasses of water\n2 tsp sugar",
        "१ नींबू\n२ गिलास पानी\n२ चम्मच चीनी",
        "१ लिंबू\n२ ग्लास पाणी\n२ चमचे साखर",
        "১টা লেবু\n২ গ্লাস জল\n২ চামচ চিনি",
      ][i],
      body: [
        "Stir the sugar into the water.\nSqueeze in the lime and stir.\nPour into two glasses.",
        "पानी में चीनी घोलें।\nनींबू निचोड़कर मिलाएँ।\nदो गिलास में डालें।",
        "पाण्यात साखर विरघळवा.\nलिंबू पिळून ढवळा.\nदोन ग्लासांत ओता.",
        "জলে চিনি গুলে নিন।\nলেবু চিপে নেড়ে নিন।\nদুটো গ্লাসে ঢালুন।",
      ][i],
      aside: [
        "The second glass was always for the postman.",
        "दूसरा गिलास हमेशा डाकिए के लिए था।",
        "दुसरा ग्लास नेहमी पोस्टमनसाठी असायचा.",
        "দ্বিতীয় গ্লাসটা ছিল ডাকপিয়নের জন্য।",
      ][i],
    },
  ];
}
