// Built-in wording in English (en), isiXhosa (xh) and Afrikaans (af).
// DRAFT: the isiXhosa and Afrikaans text should be reviewed by native speakers.
// Sentences are short on purpose. Keep them that way.

export const LANGS = ['en', 'xh', 'af'];

export const LANG_NAMES = { en: 'English', xh: 'isiXhosa', af: 'Afrikaans' };

export const VERDICTS = ['LIKELY SCAM', 'UNSURE', 'LOOKS SAFE'];

export const LABELS = {
  'LIKELY SCAM': { en: 'LIKELY SCAM', xh: 'KUNGABA YIBUQHETSEBA', af: "WAARSKYNLIK 'N SWENDEL" },
  UNSURE: { en: 'UNSURE', xh: 'AKUQINISEKANGA', af: 'ONSEKER' },
  'LOOKS SAFE': { en: 'LOOKS SAFE', xh: 'KUBONAKALA KUKHUSELEKILE', af: 'LYK VEILIG' },
};

export const SAFE_PHRASE = 'No red flags found, still be careful.';

export const NEXT_STEP = {
  'LIKELY SCAM': {
    en: 'Do not click, reply or pay. Delete it and block the sender.',
    xh: 'Musa ukucofa, ukuphendula okanye ukuhlawula. Yisuse uze ubhloke umthumeli.',
    af: 'Moenie klik, antwoord of betaal nie. Vee dit uit en blokkeer die sender.',
  },
  UNSURE: {
    en: 'Do not click or pay yet. Call the company on the number on their official website or your bank card.',
    xh: 'Musa ukucofa okanye ukuhlawula okwangoku. Biza inkampani kwinombolo esemthethweni ekwiwebhusayithi yabo okanye ekhadini lakho lebhanki.',
    af: 'Moenie nou klik of betaal nie. Bel die maatskappy by die nommer op hul amptelike webwerf of op jou bankkaart.',
  },
  'LOOKS SAFE': {
    en: `${SAFE_PHRASE} Never share your PIN or OTP.`,
    xh: 'Asifumananga zilumkiso, kodwa hlala unyamekile. Musa ukwabelana nge-PIN okanye nge-OTP yakho.',
    af: 'Geen rooi vlae gevind nie, maar bly versigtig. Moenie jou PIN of OTP deel nie.',
  },
};

// Used to reach at least 2 reasons.
export const GENERIC = {
  'LIKELY SCAM': [
    {
      en: 'This message has several scam warning signs.',
      xh: 'Esi sigidimi sinemiqondiso emininzi yobuqhetseba.',
      af: "Hierdie boodskap het baie swendel-waarskuwings.",
    },
    {
      en: 'Scammers send messages like this to many people.',
      xh: 'Abaqhetseba bathumela imiyalezo enje kubantu abaninzi.',
      af: 'Swendelaars stuur boodskappe soos hierdie aan baie mense.',
    },
  ],
  UNSURE: [
    {
      en: 'We found some warning signs, but not enough to be sure.',
      xh: 'Sifumene imiqondiso ethile yobuqhetseba, kodwa ayonelanga ukuqiniseka.',
      af: "Ons het 'n paar waarskuwings gevind, maar nie genoeg om seker te wees nie.",
    },
    {
      en: 'Check with the real company before you act.',
      xh: 'Khangela kwinkampani yokwenyani phambi kokuba wenze nantoni na.',
      af: 'Maak eers by die regte maatskappy seker voordat jy iets doen.',
    },
  ],
  'LOOKS SAFE': [
    {
      en: 'We found no common scam patterns.',
      xh: 'Asifumananga zimilo eziqhelekileyo zobuqhetseba.',
      af: 'Ons het geen bekende swendelpatrone gevind nie.',
    },
    {
      en: 'We cannot be completely sure. Only trust people you know.',
      xh: 'Asinakuqiniseka ngokupheleleyo. Kholwa kuphela abantu obaziyo.',
      af: 'Ons kan nie heeltemal seker wees nie. Vertrou net mense wat jy ken.',
    },
  ],
};

// One short reason per rule or link finding.
export const REASONS = {
  sars_refund: {
    en: 'It says SARS owes you a refund. SARS does not ask for your details by SMS or link.',
    xh: 'Ithi iSARS ikufanele imbuyekezo. ISARS ayicela iinkcukacha zakho nge-SMS okanye ngelinki.',
    af: 'Dit sê SARS skuld jou geld. SARS vra nie jou besonderhede per SMS of skakel nie.',
  },
  bank_blocked: {
    en: 'It says your account is blocked. Banks do not ask you to fix this with a link.',
    xh: 'Ithi iakhawunti yakho ivaliwe. Iibhanki azikucele ukuba uyilungise ngelinki.',
    af: "Dit sê jou rekening is geblokkeer. Banke vra jou nie om dit met 'n skakel reg te maak nie.",
  },
  prize: {
    en: 'It says you won a prize. You cannot win something you did not enter.',
    xh: 'Ithi uphumelele ibhaso. Awunakuphumelela into ongayingenelanga.',
    af: "Dit sê jy het 'n prys gewen. Jy kan nie iets wen waarvoor jy nie ingeskryf het nie.",
  },
  courier_fee: {
    en: 'It asks for a small fee to deliver a parcel. This is a common trick.',
    xh: 'Icela imali encinci yokuhambisa iparcel. Le yindlela eqhelekileyo yobuqhetseba.',
    af: "Dit vra 'n klein fooi om 'n pakkie af te lewer. Dit is 'n bekende slenter.",
  },
  hi_mum: {
    en: 'It looks like a "new number" message from a child. Call the old number to check.',
    xh: 'Ibonakala ngathi ngumyalezo othi "inombolo entsha" ovela kumntwana. Biza inombolo endala ukuqinisekisa.',
    af: 'Dit lyk soos \'n "nuwe nommer"-boodskap van \'n kind. Bel die ou nommer om seker te maak.',
  },
  job_fee: {
    en: 'It offers a job but asks you to pay first. Real jobs do not ask for money.',
    xh: 'Inika umsebenzi kodwa icela uhlawule kuqala. Imisebenzi yokwenyani ayicela mali.',
    af: "Dit bied 'n werk aan, maar vra dat jy eers betaal. Egte werk vra nie geld nie.",
  },
  job_easy_money: {
    en: 'It promises easy money for little work. This is a common trick.',
    xh: 'Ithembisa imali elula ngomsebenzi omncinci. Le yindlela eqhelekileyo yobuqhetseba.',
    af: 'Dit belowe maklike geld vir min werk. Dit is \'n bekende slenter.',
  },
  otp_pin: {
    en: 'It asks for your PIN, OTP or password. Never give these to anyone, not even a bank.',
    xh: 'Icela iPIN, i-OTP okanye iphasiwedi yakho. Ungazinikeli nakubani na, nakwibhanki.',
    af: 'Dit vra vir jou PIN, OTP of wagwoord. Gee dit nooit vir iemand nie, ook nie vir die bank nie.',
  },
  urgency: {
    en: 'It pushes you to act fast. Scammers use pressure.',
    xh: 'Ikucinezela ukuba wenze ngokukhawuleza. Abaqhetseba basebenzisa uxinezelelo.',
    af: 'Dit druk jou om vinnig op te tree. Swendelaars gebruik druk.',
  },
  pay_voucher: {
    en: 'It asks for payment by eVoucher, airtime or gift card. Real companies do not.',
    xh: 'Icela intlawulo nge-eVoucher, nge-airtime okanye ngekhadi lesipho. Iinkampani zokwenyani aziyenzi loo nto.',
    af: 'Dit vra betaling met eVoucher, lugtyd of geskenkbewys. Regte maatskappye doen dit nie.',
  },
  bank_details_changed: {
    en: 'It says banking details changed. Phone the person on a number you know first.',
    xh: 'Ithi iinkcukacha zebhanki zitshintshile. Biza umntu kwinombolo oyaziyo kuqala.',
    af: 'Dit sê bankbesonderhede het verander. Bel eers die persoon by \'n nommer wat jy ken.',
  },
  grant_scam: {
    en: 'It offers a grant or loan but asks for money or details. SASSA does not do this.',
    xh: 'Inika isibonelelo okanye imali mboleko kodwa icela imali okanye iinkcukacha. ISASSA ayikwenzi oku.',
    af: "Dit bied 'n toelae of lening aan, maar vra geld of besonderhede. SASSA doen dit nie.",
  },
  invest_scam: {
    en: 'It promises big, safe profits. Nobody can promise that.',
    xh: 'Ithembisa inzuzo enkulu nekhuselekileyo. Akukho mntu unokuthembisa oko.',
    af: 'Dit belowe groot, veilige wins. Niemand kan dit belowe nie.',
  },
  link_shortened: {
    en: 'It has a short link that hides where it goes.',
    xh: 'Inelinki emfutshane efihla apho iya khona.',
    af: "Dit het 'n kort skakel wat wegsteek waarheen dit gaan.",
  },
  link_lookalike: {
    en: 'The link copies a real bank or company name, but it is not theirs.',
    xh: 'Ilinki ilinganisa igama lebhanki okanye lenkampani yokwenyani, kodwa ayiyiyo yabo.',
    af: "Die skakel boots 'n regte bank of maatskappy na, maar dit is nie hulle s'n nie.",
  },
  link_brand_mismatch: {
    en: 'It names a real company, but the link goes somewhere else.',
    xh: 'Ikhankanya inkampani yokwenyani, kodwa ilinki iya kwenye indawo.',
    af: "Dit noem 'n regte maatskappy, maar die skakel gaan elders heen.",
  },
  link_tld: {
    en: 'The link ends in an odd web address often used by scammers.',
    xh: 'Ilinki ipheliswa ngedilesi yewebhusayithi engaqhelekanga esetyenziswa ngabaqhetseba.',
    af: "Die skakel eindig op 'n vreemde webadres wat swendelaars dikwels gebruik.",
  },
  link_ip: {
    en: 'The link is just numbers, not a real website name.',
    xh: 'Ilinki yinani yamanani kuphela, ayigameli lewebhusayithi yokwenyani.',
    af: "Die skakel is net syfers, nie 'n regte webwerfnaam nie.",
  },
  link_at: {
    en: 'The link uses a trick to hide the real website.',
    xh: 'Ilinki isebenzisa ubuqhetseba ukufihla iwebhusayithi yokwenyani.',
    af: "Die skakel gebruik 'n slenter om die regte webwerf weg te steek.",
  },
  phone_premium: {
    en: 'It gives a premium-rate number that can cost you a lot.',
    xh: 'Inika inombolo ebiza kakhulu ekunokukuxabisa imali eninzi.',
    af: "Dit gee 'n premiumtarief-nommer wat jou baie kan kos.",
  },
};

export function labelFor(verdict, lang) {
  return LABELS[verdict][lang] || LABELS[verdict].en;
}
