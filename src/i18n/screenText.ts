import type { Language } from '../types';

/**
 * Plain screen text for the front door, the shop home page and the top menu,
 * in the three languages the app offers. Kept separate from translations.ts so
 * the wording of one screen can change without touching the rest.
 * English must stay exactly as before, because tests and help guides match it.
 */
export interface AuthCopy {
  help: string;
  tagline: string;
  newShop: string;
  login: string;
  titleCreate: string;
  subCreate: string;
  titleSignIn: string;
  subSignIn: string;
  phone: string;
  sendCode: string;
  sendingCode: string;
  titleOtp: string;
  subOtp: string;
  otpLabel: string;
  verifyCode: string;
  verifying: string;
  codeSent: (phone: string) => string;
  titleRegister: string;
  subRegister: string;
  pinLabel: string;
  pinRepeat: string;
  createShop: string;
  creatingShop: string;
  titleUnlock: string;
  subUnlock: string;
  openShop: string;
  unlocking: string;
  forgotPinLink: string;
  titleRecover: string;
  subRecover: string;
  recoveryCodeLabel: string;
  newPin: string;
  repeatNewPin: string;
  resetPinOpen: string;
  resetting: string;
  backToPin: string;
  lockedBadge: string;
  unlockOfflineNote: string;
  unlockShop: (name: string) => string;
  unlockBtn: string;
  changePhone: (phone: string) => string;
  msgPhoneVerified: string;
  msgPhoneVerifiedRegister: string;
  msgPinLocked: string;
  msgBothLocked: string;
  msgApprovedReady: string;
  waitingTitle: string;
  waitingBody: (date: string) => string;
  approvedTitle: string;
  approvedBody: string;
  completeApproved: string;
  setNewPin: string;
  savingPin: string;
  signOutShop: string;
  tooManyTries: (wait: string) => string;
  wrongPin: string;
  enterPin4: string;
  enterShopName: string;
  pinFourNumbers: string;
  pinsDontMatch: string;
  enterOtp6: string;
  invalidCode: string;
  needInternet: string;
  captchaFirst: string;
  smsFailed: string;
  registerFailed: string;
  wrongPinRetry: string;
  recoveryFailed: string;
  resetFailed: string;
  enterRecovery: string;
  newPinsDontMatch: string;
  offlineNeedNet: string;
  footer: string;
  privacy: string;
  terms: string;
  security: string;
  adminSignIn: string;
  securityCheck: string;
  protectedNote: string;
}

export const authCopy: Record<Language, AuthCopy> = {
  en: {
    help: 'Help',
    tagline: 'Simple sales, stock & credit for Zambian shops',
    newShop: 'New shop',
    login: 'Log In to Shop',
    titleCreate: 'Create your shop',
    subCreate: 'Verify your MTN, Airtel, or Zamtel number to start your free trial.',
    titleSignIn: 'Sign in to your shop',
    subSignIn: 'Verify your mobile number with an SMS code, then enter your 4-digit PIN.',
    phone: 'Phone Number',
    sendCode: 'Send SMS code',
    sendingCode: 'Sending code…',
    titleOtp: 'Enter SMS verification code',
    subOtp: 'Enter the 6-digit code sent to your phone.',
    otpLabel: '6-digit SMS code',
    verifyCode: 'Verify SMS code',
    verifying: 'Verifying…',
    codeSent: (phone) => `We sent a 6-digit SMS code to ${phone}.`,
    titleRegister: 'Set up your shop & PIN',
    subRegister: 'Choose a 4-digit PIN for fast daily offline unlocking.',
    pinLabel: 'Choose 4-Digit PIN',
    pinRepeat: 'Repeat 4-Digit PIN',
    createShop: 'Create New Shop',
    creatingShop: 'Creating shop…',
    titleUnlock: 'Enter your shop PIN',
    subUnlock: 'Your PIN protects your shop even if someone swaps your SIM card.',
    openShop: 'Open my shop',
    unlocking: 'Unlocking…',
    forgotPinLink: 'Forgot PIN or locked out? Use recovery code',
    titleRecover: 'Recover shop PIN',
    subRecover: 'Enter the one-time recovery code saved when you created your shop.',
    recoveryCodeLabel: 'One-time recovery code',
    newPin: 'New 4-Digit PIN',
    repeatNewPin: 'Repeat New PIN',
    resetPinOpen: 'Reset PIN & open shop',
    resetting: 'Resetting PIN…',
    backToPin: 'Back to 4-digit PIN entry',
    lockedBadge: 'Screen locked',
    unlockOfflineNote: 'Unlock works offline on this phone',
    unlockShop: (name) => `Unlock ${name}`,
    unlockBtn: 'Unlock shop',
    changePhone: (phone) => `Change phone number (${phone})`,
    msgPhoneVerified: 'Phone verified. Enter your 4-digit shop PIN to unlock your shop.',
    msgPhoneVerifiedRegister: 'Phone verified. Choose your shop name and 4-digit PIN.',
    msgPinLocked:
      'New-device PIN sign-in is currently locked for this shop. Enter your one-time recovery code to set a new PIN.',
    msgBothLocked:
      'Both PIN and recovery-code entry are temporarily locked for this shop. Wait for the cooldown or contact support for a 72-hour PIN reset.',
    msgApprovedReady:
      'Your 72-hour support-approved PIN reset is ready. Choose a new 4-digit shop PIN below.',
    waitingTitle: '72-hour support PIN reset in waiting period',
    waitingBody: (date) => `You can set a new PIN without a recovery code after ${date}.`,
    approvedTitle: 'Approved 72-hour PIN reset ready',
    approvedBody:
      'The 72-hour safety waiting period has finished. Choose a new 4-digit PIN below — CountUp will also give you a brand-new one-time recovery code to write down.',
    completeApproved: 'Complete 72-hour approved PIN reset',
    setNewPin: 'Set new PIN & open shop',
    savingPin: 'Saving new PIN…',
    signOutShop: 'Sign out of this shop',
    tooManyTries: (wait) =>
      `Too many incorrect PIN tries on this phone. Wait ${wait} before trying again.`,
    wrongPin: 'Incorrect PIN. Check your 4-digit PIN and try again.',
    enterPin4: 'Enter your 4-digit shop PIN.',
    enterShopName: 'Enter your shop name.',
    pinFourNumbers: 'Choose a PIN with exactly 4 numbers.',
    pinsDontMatch: 'The two PINs do not match.',
    enterOtp6: 'Enter the 6-digit SMS verification code.',
    invalidCode: 'Invalid or expired SMS code.',
    needInternet: 'Connect to the internet to receive your SMS verification code.',
    captchaFirst: 'Complete the security check first.',
    smsFailed: 'Could not send SMS code. Try again.',
    registerFailed: 'Could not register shop. Try again.',
    wrongPinRetry: 'Incorrect PIN. Try again.',
    recoveryFailed: 'Recovery code could not be verified.',
    resetFailed: 'Could not complete approved PIN reset. Try again.',
    enterRecovery: 'Enter your one-time recovery code.',
    newPinsDontMatch: 'The two new PINs do not match.',
    offlineNeedNet: 'Connect to the internet for SMS verification on a new session.',
    footer: 'Works offline after setup · All amounts in ZMW (Kwacha)',
    privacy: 'Privacy Policy',
    terms: 'Terms',
    security: 'Security',
    adminSignIn: 'Admin sign in',
    securityCheck: 'Security check',
    protectedNote: 'Protected by SMS one-time verification code',
  },
  bem: {
    help: 'Ubwafwilisho',
    tagline: 'Malonda, ifipe ne makongole ca bwangu ku mashopu ya Zambia',
    newShop: 'Shopu ipya',
    login: 'Ingileni mu Shopu',
    titleCreate: 'Isuleni shopu yenu',
    subCreate: 'Suminisheni nambala ya MTN, Airtel, nelyo Zamtel pakutampa inshiku 30 sha mahala.',
    titleSignIn: 'Ingileni mu shopu yenu',
    subSignIn:
      'Suminisheni nambala ya foni ne code ya SMS, elyo mwingishe PIN yenu ya manambala 4.',
    phone: 'Nambala ya Foni',
    sendCode: 'Tumeni code ya SMS',
    sendingCode: 'Kutuma code…',
    titleOtp: 'Ingisheni code ya SMS',
    subOtp: 'Ingisheni manambala 6 ayatumwe pa foni yenu.',
    otpLabel: 'Code ya SMS ya manambala 6',
    verifyCode: 'Suminisheni code',
    verifying: 'Kusuminisha…',
    codeSent: (phone) => `Tatumine code ya SMS ya manambala 6 ku ${phone}.`,
    titleRegister: 'Bikeni shopu yenu ne PIN',
    subRegister: 'Saleni PIN ya manambala 4 pakwisula bwangu cila bushiku nga tapali neti.',
    pinLabel: 'Saleni PIN ya Manambala 4',
    pinRepeat: 'Oneni PIN ya Manambala 4',
    createShop: 'Isuleni shopu',
    creatingShop: 'Kwisula shopu…',
    titleUnlock: 'Ingisheni PIN ya shopu',
    subUnlock: 'PIN yenu ilinda shopu yenu nangu umuntu alungule SIM kenu.',
    openShop: 'Isuleni shopu yane',
    unlocking: 'Kwisula…',
    forgotPinLink: 'Mwaba PIN? Bomfeni recovery code',
    titleRecover: 'Bwelekeni PIN ya shopu',
    subRecover: 'Ingisheni recovery code ya kapamo iyo mwasungile pa kusanga shopu.',
    recoveryCodeLabel: 'Recovery code ya kapamo',
    newPin: 'PIN ipya ya Manambala 4',
    repeatNewPin: 'Oneni PIN ipya',
    resetPinOpen: 'Aluleni PIN no kwisula shopu',
    resetting: 'Kwalula PIN…',
    backToPin: 'Bweleleni ku PIN ya manambala 4',
    lockedBadge: 'Screen yacingililwe',
    unlockOfflineNote: 'Ukwisula kulacitika nga tapali neti pa foni iyi',
    unlockShop: (name) => `Isuleni ${name}`,
    unlockBtn: 'Isuleni shopu',
    changePhone: (phone) => `Aluleni nambala ya foni (${phone})`,
    msgPhoneVerified: 'Foni yasuminishwa. Ingisheni PIN yenu ya manambala 4 pakwisula shopu.',
    msgPhoneVerifiedRegister: 'Foni yasuminishwa. Saleni ishina lye shopu ne PIN ya manambala 4.',
    msgPinLocked:
      'Ukwisula ne PIN pa foni ipya kwacingililwe ku shopu iyi. Ingisheni recovery code yenu ya kapamo pakubika PIN ipya.',
    msgBothLocked:
      'Ukwingisha PIN na recovery code fyalekwa panshita iyi ku shopu iyi. Loleni inshita ipwe nelyo lungeni support pa 72-hour PIN reset.',
    msgApprovedReady:
      'Reset ya PIN ya 72 hours yasuminishwa ni support yalolela. Saleni PIN ipya ya manambala 4 pano.',
    waitingTitle: 'Reset ya PIN ya 72 hours ilolela',
    waitingBody: (date) => `Mungabika PIN ipya ukwabula recovery code panyuma ya ${date}.`,
    approvedTitle: 'Reset ya PIN ya 72 hours yabwela',
    approvedBody:
      'Inshita sha 72 sha cingililo shapwa. Saleni PIN ipya ya manambala 4 pano — CountUp ikamupela ne recovery code ipya ya kapamo.',
    completeApproved: 'Pwishisheni reset ya PIN ya 72 hours',
    setNewPin: 'Bikeni PIN ipya no kwisula shopu',
    savingPin: 'Kubika PIN ipya…',
    signOutShop: 'Fumeni mu shopu iyi',
    tooManyTries: (wait) =>
      `Mwaeshele PIN imbi ikafula pa foni iyi. Loleni ${wait} cinebe musanebwelete.`,
    wrongPin: 'PIN telungile. Oneni PIN yenu ya manambala 4 kabili.',
    enterPin4: 'Ingisheni PIN yenu ya shopu ya manambala 4.',
    enterShopName: 'Ingisheni ishina lye shopu yenu.',
    pinFourNumbers: 'Saleni PIN ya manambala 4 peka.',
    pinsDontMatch: 'PIN shibili tasumanine.',
    enterOtp6: 'Ingisheni code ya SMS ya manambala 6.',
    invalidCode: 'Code ya SMS telungile nelyo yapwa inshita.',
    needInternet: 'Lungeni intaneti pakupokelela code ya SMS.',
    captchaFirst: 'Pwishisheni ukusuminisha icilolelo pakutampa.',
    smsFailed: 'Tafiletwale ukutuma code ya SMS. Esheni kabili.',
    registerFailed: 'Tafiletwale ukusanga shopu. Esheni kabili.',
    wrongPinRetry: 'PIN telungile. Esheni kabili.',
    recoveryFailed: 'Recovery code teyasuminishwa.',
    resetFailed: 'Reset ya PIN teyapwishishe. Esheni kabili.',
    enterRecovery: 'Ingisheni recovery code yenu ya kapamo.',
    newPinsDontMatch: 'PIN shibili shipya tasumanine.',
    offlineNeedNet: 'Lungeni intaneti pakupokelela SMS pa nshita ipya.',
    footer: 'Kalacita nga tapali neti · Ndalama shonse ni ZMW (Kwacha)',
    privacy: 'Ifyebo Fyenu',
    terms: 'Amalango',
    security: 'Ubulungami',
    adminSignIn: 'Ingileni nga Admin',
    securityCheck: 'Ukusuminisha',
    protectedNote: 'Kucingililwa ne code ya SMS ya kapamo',
  },
  nya: {
    help: 'Chithandizo',
    tagline: 'Malonda, katundu ndi mangawa osavuta a mashopu a ku Zambia',
    newShop: 'Shopu yatsopano',
    login: 'Lowani mu Shopu',
    titleCreate: 'Pangani shopu yanu',
    subCreate:
      'Tsimikizani nambala ya MTN, Airtel, kapena Zamtel kuti muyambe masiku 30 a zaulere.',
    titleSignIn: 'Lowani mu shopu yanu',
    subSignIn: 'Tsimikizani nambala ya foni ndi code ya SMS, kenako lowetsani PIN ya manambala 4.',
    phone: 'Nambala ya Foni',
    sendCode: 'Tumizani code ya SMS',
    sendingCode: 'Tikutumiza code…',
    titleOtp: 'Lowetsani code ya SMS',
    subOtp: 'Lowetsani manambala 6 omwe atumizidwa pa foni yanu.',
    otpLabel: 'Code ya SMS ya manambala 6',
    verifyCode: 'Tsimikizani code',
    verifying: 'Tikutsimikiza…',
    codeSent: (phone) => `Tatumiza code ya SMS ya manambala 6 ku ${phone}.`,
    titleRegister: 'Konzani shopu yanu ndi PIN',
    subRegister:
      'Sankhani PIN ya manambala 4 kuti mutsegule mwachangu tsiku lililonse popanda net.',
    pinLabel: 'Sankhani PIN ya Manambala 4',
    pinRepeat: 'Bwerezani PIN ya Manambala 4',
    createShop: 'Pangani shopu',
    creatingShop: 'Tikupanga shopu…',
    titleUnlock: 'Lowetsani PIN ya shopu',
    subUnlock: 'PIN yanu imateteza shopu yanu ngakhale wina asinthe SIM yanu.',
    openShop: 'Tsegulani shopu yanga',
    unlocking: 'Tikutsegula…',
    forgotPinLink: 'Mwayiwala PIN? Gwiritsani recovery code',
    titleRecover: 'Bwezeretsani PIN ya shopu',
    subRecover: 'Lowetsani recovery code ya kamodzi imene munasunga pamene munapanga shopu.',
    recoveryCodeLabel: 'Recovery code ya kamodzi',
    newPin: 'PIN yatsopano ya Manambala 4',
    repeatNewPin: 'Bwerezani PIN yatsopano',
    resetPinOpen: 'Sinthani PIN ndi kutsegula shopu',
    resetting: 'Tikusintha PIN…',
    backToPin: 'Bwererani ku PIN ya manambala 4',
    lockedBadge: 'Sikilini yatsekedwa',
    unlockOfflineNote: 'Kutsegula kumagwira popanda net pa foni iyi',
    unlockShop: (name) => `Tsegulani ${name}`,
    unlockBtn: 'Tsegulani shopu',
    changePhone: (phone) => `Sinthani nambala ya foni (${phone})`,
    msgPhoneVerified: 'Foni yatsimikizika. Lowetsani PIN yanu ya manambala 4 kuti mutsegule shopu.',
    msgPhoneVerifiedRegister: 'Foni yatsimikizika. Sankhani dzina la shopu ndi PIN ya manambala 4.',
    msgPinLocked:
      'Kulowa ndi PIN pa foni yatsopano kwatsekedwa pa shopu iyi. Lowetsani recovery code yanu ya kamodzi kuti mukhazikitse PIN yatsopano.',
    msgBothLocked:
      'PIN ndi recovery code zatsekedwa kwakanthawi pa shopu iyi. Dikirani nthawi ithe kapena lumikizanani ndi support pa 72-hour PIN reset.',
    msgApprovedReady:
      'Kukonza PIN kwa maola 72 kovomerezedwa ndi support kwakonzeka. Sankhani PIN yatsopano ya manambala 4 pansi.',
    waitingTitle: 'Kukonza PIN kwa maola 72 kukudikira',
    waitingBody: (date) =>
      `Mutha kukhazikitsa PIN yatsopano popanda recovery code pambuyo pa ${date}.`,
    approvedTitle: 'Kukonza PIN kwa maola 72 kwakonzeka',
    approvedBody:
      'Nthawi yoteteza ya maola 72 yatha. Sankhani PIN yatsopano ya manambala 4 pansi — CountUp idzakupatsaninso recovery code yatsopano ya kamodzi.',
    completeApproved: 'Malizani kukonza PIN kwa maola 72',
    setNewPin: 'Khazikitsani PIN yatsopano ndi kutsegula shopu',
    savingPin: 'Tikusunga PIN yatsopano…',
    signOutShop: 'Tulukani mu shopu iyi',
    tooManyTries: (wait) =>
      `Mwayesa PIN yolakwika kambiri pa foni iyi. Dikirani ${wait} musanayesenso.`,
    wrongPin: "PIN yolakwika. Yang'anani PIN yanu ya manambala 4 ndi kuyesanso.",
    enterPin4: 'Lowetsani PIN ya shopu ya manambala 4.',
    enterShopName: 'Lowetsani dzina la shopu yanu.',
    pinFourNumbers: 'Sankhani PIN ya manambala 4 basi.',
    pinsDontMatch: 'PIN ziwiri sizikugwirizana.',
    enterOtp6: 'Lowetsani code ya SMS ya manambala 6.',
    invalidCode: 'Code ya SMS yolakwika kapena yatha nthawi.',
    needInternet: 'Lumikizani intaneti kuti mulandire code ya SMS.',
    captchaFirst: 'Tsimikizani chitetezo choyamba.',
    smsFailed: 'Sitinathe kutumiza code ya SMS. Yesaninso.',
    registerFailed: 'Sitinathe kupanga shopu. Yesaninso.',
    wrongPinRetry: 'PIN yolakwika. Yesaninso.',
    recoveryFailed: 'Recovery code sinatsimikizike.',
    resetFailed: 'Sitinathe kumaliza kukonza PIN. Yesaninso.',
    enterRecovery: 'Lowetsani recovery code yanu ya kamodzi.',
    newPinsDontMatch: 'PIN ziwiri zatsopano sizikugwirizana.',
    offlineNeedNet: 'Lumikizani intaneti kuti mulandire SMS pa nthawi yatsopano.',
    footer: 'Zimagwira popanda net pambuyo pokonza · Ndalama zonse ni ZMW (Kwacha)',
    privacy: 'Chinsinsi Chanu',
    terms: 'Malamulo',
    security: 'Chitetezo',
    adminSignIn: 'Lowani ngati Admin',
    securityCheck: 'Chitetezo',
    protectedNote: 'Kutetezedwa ndi code ya SMS ya kamodzi',
  },
};

export interface HomeCopy {
  welcome: (name: string) => string;
  offline: string;
  waitingSync: (n: number) => string;
  allSynced: string;
  recount: (n: number) => string;
  reviewStock: string;
  firstProduct: string;
  stockReady: string;
  step1: string;
  step2: string;
  step3: string;
  addProduct: string;
  addProductShort: string;
  quickActions: string;
  recordSale: string;
  viewCredit: string;
  viewReports: string;
  today: string;
  salesRecorded: (n: number) => string;
  openReport: string;
  sales: string;
  soldToday: string;
  moneyReceived: string;
  cashMomoToday: string;
  moreNumbers: string;
  cashAndMomo: string;
  cash: string;
  momo: string;
  creditSales: string;
  repayments: string;
  creditOutstanding: string;
  customersOwe: (n: number) => string;
  grossProfit: string;
  partialCosts: string;
  beforeExpenses: string;
  addBuyingPrices: string;
  noSalesYet: string;
  lowStock: string;
  viewStock: string;
  left: (n: number) => string;
  moreInStock: (n: number) => string;
  recent: string;
  allReports: string;
  needHand: string;
  repayment: string;
  mobileMoney: string;
  mobileMoneySale: string;
  creditSale: string;
  cashSale: string;
  items: (n: number) => string;
}

export const homeCopy: Record<Language, HomeCopy> = {
  en: {
    welcome: (name) => `Welcome, ${name}`,
    offline: 'Offline',
    waitingSync: (n) => `${n} waiting to sync`,
    allSynced: 'All changes synced',
    recount: (n) => `${n} stock ${n === 1 ? 'item needs' : 'items need'} a recount after syncing.`,
    reviewStock: 'Review stock',
    firstProduct: 'Add your first product',
    stockReady: 'Your stock list is ready when you are.',
    step1: 'Add the goods you sell.',
    step2: 'Tap a product in Sell to record a sale.',
    step3: "Come back here to see today's money.",
    addProduct: 'Add product',
    addProductShort: 'Add a product',
    quickActions: 'Quick actions',
    recordSale: 'Record a sale',
    viewCredit: 'View credit',
    viewReports: 'View reports',
    today: 'Today',
    salesRecorded: (n) => `${n} ${n === 1 ? 'sale' : 'sales'} recorded`,
    openReport: 'Open report',
    sales: 'Sales',
    soldToday: 'What you sold today',
    moneyReceived: 'Money received',
    cashMomoToday: 'Cash and Mobile Money in today',
    moreNumbers: 'More numbers',
    cashAndMomo: 'Cash and Mobile Money',
    cash: 'Cash',
    momo: 'MoMo',
    creditSales: 'Credit sales',
    repayments: 'Repayments',
    creditOutstanding: 'Credit outstanding',
    customersOwe: (n) => `${n} ${n === 1 ? 'customer owes' : 'customers owe'} you`,
    grossProfit: 'Gross profit',
    partialCosts: 'Partial · some costs unknown',
    beforeExpenses: 'Before expenses',
    addBuyingPrices: 'Add buying prices to calculate',
    noSalesYet: 'No sales yet',
    lowStock: 'Low stock',
    viewStock: 'View stock',
    left: (n) => `${n} left`,
    moreInStock: (n) => `And ${n} more in Stock.`,
    recent: 'Recent transactions',
    allReports: 'All reports',
    needHand: 'Need a hand? Open the guide',
    repayment: 'Repayment',
    mobileMoney: 'Mobile Money',
    mobileMoneySale: 'Mobile Money sale',
    creditSale: 'Credit sale',
    cashSale: 'Cash sale',
    items: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
  },
  bem: {
    welcome: (name) => `Mwapoleni, ${name}`,
    offline: 'Tapali Neti',
    waitingSync: (n) => `${n} filolela ukulondololwa`,
    allSynced: 'Fyonse fyabikwa',
    recount: (n) => `Ifipe ${n} filolela ukubalwa kabili pa numba imbi.`,
    reviewStock: 'Moneni ifipe',
    firstProduct: 'Bikeni icipimo cenu capabili',
    stockReady: 'Icikwato ca fipe cenu cilolela nga mwabomba.',
    step1: 'Bikeni ifipe fimushitisha.',
    step2: 'Tineni icipimo muli Shitisheni pakubika malonda.',
    step3: 'Bweleleni pano ukumona indalama sha lelo.',
    addProduct: 'Bikeni icipimo',
    addProductShort: 'Bikeni icipimo cipya',
    quickActions: 'Ifyo mwingacita bwangu',
    recordSale: 'Bikeni malonda',
    viewCredit: 'Moneni amakongole',
    viewReports: 'Moneni amalyashi',
    today: 'Lelo',
    salesRecorded: (n) => `malonda ${n} yabikwa`,
    openReport: 'Isuleni amalyashi',
    sales: 'Malonda',
    soldToday: 'Ifyo mwashitisha lelo',
    moneyReceived: 'Indalama shapokelelwa',
    cashMomoToday: 'Cash ne MoMo ishapokelelwa lelo',
    moreNumbers: 'Inimero shimbi',
    cashAndMomo: 'Cash ne Mobile Money',
    cash: 'Cash',
    momo: 'MoMo',
    creditSales: 'Malonda pa kongole',
    repayments: 'Indalama shalipilwa',
    creditOutstanding: 'Amakongole yashelepo',
    customersOwe: (n) => `abashita ${n} bakukwetele indalama`,
    grossProfit: 'Bunonshi bwapamo',
    partialCosts: 'Bumo peka · imitengo imo taimenwa',
    beforeExpenses: 'Kabili indalama shaonawilwe',
    addBuyingPrices: 'Bikeni umutengo wa kushitila pakubala',
    noSalesYet: 'Tapali malonda',
    lowStock: 'Ifipe fili pepi kupwa',
    viewStock: 'Moneni ifipe',
    left: (n) => `${n} shashelepo`,
    moreInStock: (n) => `Na fimbipo ${n} muli Ifipe.`,
    recent: 'Ifyalembwa nomba',
    allReports: 'Amalyashi yonse',
    needHand: 'Mulefwaya ubwafwilisho? Isuleni icitabo',
    repayment: 'Ukulipila',
    mobileMoney: 'Mobile Money',
    mobileMoneySale: 'Malonda pa Mobile Money',
    creditSale: 'Malonda pa kongole',
    cashSale: 'Malonda pa cash',
    items: (n) => `ifipe ${n}`,
  },
  nya: {
    welcome: (name) => `Takulandirani, ${name}`,
    offline: 'Palibe Net',
    waitingSync: (n) => `${n} zikudikira kusungidwa`,
    allSynced: 'Zonse zasungidwa',
    recount: (n) => `Katundu ${n} akufunika kuwerengedwanso pambuyo posungidwa.`,
    reviewStock: 'Onani katundu',
    firstProduct: 'Onjezani katundu wanu woyamba',
    stockReady: 'Mndandanda wa katundu wanu uli wokonzeka.',
    step1: 'Onjezani zinthu zomwe mumagulitsa.',
    step2: 'Dindani katundu mu Gulitsani kuti mulembe malonda.',
    step3: 'Bwererani kuno kuti muone ndalama za lero.',
    addProduct: 'Onjezani katundu',
    addProductShort: 'Onjezani katundu watsopano',
    quickActions: 'Zochita mwachangu',
    recordSale: 'Lembani malonda',
    viewCredit: 'Onani mangawa',
    viewReports: 'Onani malipoti',
    today: 'Lero',
    salesRecorded: (n) => `malonda ${n} alembedwa`,
    openReport: 'Tsegulani lipoti',
    sales: 'Malonda',
    soldToday: 'Zomwe munagulitsa lero',
    moneyReceived: 'Ndalama zolandiridwa',
    cashMomoToday: 'Cash ndi MoMo zolowa lero',
    moreNumbers: 'Manambala ena',
    cashAndMomo: 'Cash ndi Mobile Money',
    cash: 'Cash',
    momo: 'MoMo',
    creditSales: 'Malonda a mangawa',
    repayments: 'Zolipira',
    creditOutstanding: 'Mangawa otsala',
    customersOwe: (n) => `makasitomala ${n} ali ndi mangawa kwa inu`,
    grossProfit: 'Phindu lopambana',
    partialCosts: "Pang'ono · mitengo ina sikudziwika",
    beforeExpenses: 'Pamene ndalama zogwiritsidwa ntchito sizinachotsedwe',
    addBuyingPrices: 'Onjezani mitengo yogulira kuti muwerenge',
    noSalesYet: 'Palibe malonda',
    lowStock: "Katundu watsala pang'ono",
    viewStock: 'Onani katundu',
    left: (n) => `${n} zatsala`,
    moreInStock: (n) => `Ndipo ${n} zina zili mu Katundu.`,
    recent: 'Zolembedwa posachedwa',
    allReports: 'Malipoti onse',
    needHand: 'Mukufuna thandizo? Tsegulani buku',
    repayment: 'Kubweza',
    mobileMoney: 'Mobile Money',
    mobileMoneySale: 'Malonda a Mobile Money',
    creditSale: 'Malonda a mangawa',
    cashSale: 'Malonda a cash',
    items: (n) => `katundu ${n}`,
  },
};

export interface MenuCopy {
  language: string;
  changeLanguage: string;
  subscription: string;
  subscriptionHint: string;
  privacy: string;
  terms: string;
  security: string;
  platformAdmin: string;
  platformAdminHint: string;
  accountAccess: string;
  changePin: string;
  dataBackups: string;
  lockScreen: string;
  deleteShop: string;
  synced: string;
  unsynced: (n: number) => string;
  offline: string;
  lowOnStock: (n: number) => string;
  owesYou: (n: number) => string;
  helpGuide: string;
  settings: string;
  adminTitle: string;
  adminSub: string;
  accountEmail: string;
  password: string;
  openConsole: string;
  verifyingAccess: string;
  forgotPassword: string;
  totpLabel: string;
  totpHint: string;
  verifyTotp: string;
  backToShop: string;
  adminPanelLabel: string;
  adminTwoFaNote: string;
  adminFooterNote: string;
  twoFaSetupTitle: string;
  toShopSignIn: string;
}

export const menuCopy: Record<Language, MenuCopy> = {
  en: {
    language: 'Language',
    changeLanguage: 'Change language',
    subscription: 'Subscription Plan',
    subscriptionHint: 'Manage your plan & billing',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    security: 'Security',
    platformAdmin: 'Platform Admin',
    platformAdminHint: 'Shops, plans & deactivation',
    accountAccess: 'Account & cloud access',
    changePin: 'Change PIN',
    dataBackups: 'Data & backups',
    lockScreen: 'Lock screen',
    deleteShop: 'Delete Shop & Data',
    synced: 'Synced',
    unsynced: (n) => `${n} unsynced`,
    offline: 'Offline',
    lowOnStock: (n) => `${n} item${n > 1 ? 's' : ''} low on stock`,
    owesYou: (n) => `${n} ${n === 1 ? 'customer owes' : 'customers owe'} you money`,
    helpGuide: 'Help guide',
    settings: 'Settings',
    adminTitle: 'Admin sign in',
    adminSub:
      'Sign in with the pre-authorized platform account. Access requires two-factor verification.',
    accountEmail: 'Account email',
    password: 'Password',
    openConsole: 'Open admin console',
    verifyingAccess: 'Verifying access…',
    forgotPassword: 'Forgot password?',
    totpLabel: '6-digit authenticator code',
    totpHint: 'Type all 6 digits. The button turns on when the code is complete.',
    verifyTotp: 'Verify 2FA & open admin console',
    backToShop: 'Back to shop sign in',
    adminPanelLabel: 'CountUp Zambia · Platform Administration',
    adminTwoFaNote:
      'Two-factor authenticator verification (TOTP, aal2) is required for platform administration.',
    adminFooterNote:
      'Only a verified platform identity with active TOTP two-factor authentication (aal2) can enter the admin console.',
    twoFaSetupTitle: 'Set up your Authenticator App (one-time setup)',
    toShopSignIn: 'Back to shop sign in',
  },
  bem: {
    language: 'Ululimi',
    changeLanguage: 'Aluleni ululimi',
    subscription: 'Pulani ya Shopu',
    subscriptionHint: 'Loleni pulani ne malipilo',
    privacy: 'Ifyebo Fyenu',
    terms: 'Amalango',
    security: 'Ubulungami',
    platformAdmin: 'Umuwine wa Platform',
    platformAdminHint: 'Mashopu, pulani no kufumya',
    accountAccess: 'Akaunti ne cloud',
    changePin: 'Aluleni PIN',
    dataBackups: 'Ifyebo no kusunga',
    lockScreen: 'Cingilileni screen',
    deleteShop: 'Fumyeni Shopu ne Fyebo',
    synced: 'Fyabikwa',
    unsynced: (n) => `${n} tafibikwe`,
    offline: 'Tapali Neti',
    lowOnStock: (n) => `ifipe ${n} fili pepi kupwa`,
    owesYou: (n) => `abashita ${n} bakukwetele indalama`,
    helpGuide: 'Icitabo ca bwafwilisho',
    settings: 'Ifyakonka',
    adminTitle: 'Ingileni nga Admin',
    adminSub: 'Ingileni ne akaunti ya platform. Kwalomba 2FA.',
    accountEmail: 'Email ya akaunti',
    password: 'Password',
    openConsole: 'Isuleni admin console',
    verifyingAccess: 'Kusuminisha…',
    forgotPassword: 'Mwaba password?',
    totpLabel: 'Code ya manambala 6',
    totpHint: 'Ingisheni manambala 6 yonse. Buteni lwasuka nga yapwa.',
    verifyTotp: 'Suminisheni 2FA no kwisula console',
    backToShop: 'Bweleleni ku kwisula shopu',
    adminPanelLabel: 'CountUp Zambia · Ubukoka bwa Platform',
    adminTwoFaNote: 'Kwalomba 2FA (TOTP, aal2) pa ubukoka bwa platform.',
    adminFooterNote: 'Peka umuntu wasuminishwa ne 2FA (aal2) ewingila mu admin console.',
    twoFaSetupTitle: 'Bikeni app ya Authenticator (kapamo)',
    toShopSignIn: 'Bweleleni ku kwisula shopu',
  },
  nya: {
    language: 'Chinenero',
    changeLanguage: 'Sinthani chinenero',
    subscription: 'Dongosolo la Shopu',
    subscriptionHint: "Yang'anani dongosolo ndi malipiro",
    privacy: 'Chinsinsi Chanu',
    terms: 'Malamulo',
    security: 'Chitetezo',
    platformAdmin: 'Mwininyumba wa Pulatifomu',
    platformAdminHint: 'Mashopu, madongosolo ndi kuchotsa',
    accountAccess: 'Akaunti ndi cloud',
    changePin: 'Sinthani PIN',
    dataBackups: 'Zolembedwa ndi zosunga',
    lockScreen: 'Tsekani sikilini',
    deleteShop: 'Chotsani Shopu ndi Zolembedwa',
    synced: 'Zasungidwa',
    unsynced: (n) => `${n} sizinasungidwe`,
    offline: 'Palibe Net',
    lowOnStock: (n) => `katundu ${n} watsala pang'ono`,
    owesYou: (n) => `makasitomala ${n} ali ndi mangawa kwa inu`,
    helpGuide: 'Buku lothandizira',
    settings: 'Zokonza',
    adminTitle: 'Lowani ngati Admin',
    adminSub: 'Lowani ndi akaunti ya pulatifomu. Mukufunika 2FA.',
    accountEmail: 'Email ya akaunti',
    password: 'Password',
    openConsole: 'Tsegulani admin console',
    verifyingAccess: 'Tikutsimikiza…',
    forgotPassword: 'Mwayiwala password?',
    totpLabel: 'Code ya manambala 6',
    totpHint: 'Lowetsani manambala 6 onse. Batani limatseguka code ikakwana.',
    verifyTotp: 'Tsimikizani 2FA ndi kutsegula console',
    backToShop: 'Bwererani ku kutsegula shopu',
    adminPanelLabel: 'CountUp Zambia · Utsogoleri wa Pulatifomu',
    adminTwoFaNote: 'Mukufunika 2FA (TOTP, aal2) pa utsogoleri wa pulatifomu.',
    adminFooterNote: 'Mkati mwa console mumalowa ndi akaunti yotsimikizika ndi 2FA (aal2) yokha.',
    twoFaSetupTitle: 'Konzani app ya Authenticator (kamodzi)',
    toShopSignIn: 'Bwererani ku kutsegula shopu',
  },
};
