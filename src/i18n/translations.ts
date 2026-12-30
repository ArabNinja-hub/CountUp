import { Language } from '../types';

export interface Translations {
  appName: string;
  tagline: string;
  // Tabs
  tabHome: string;
  tabSell: string;
  tabStock: string;
  tabCredit: string;
  tabReports: string;
  // Sell
  quickSale: string;
  searchItem: string;
  pickItems: string;
  qty: string;
  total: string;
  paidNow: string;
  paidCash: string;
  paidMomo: string;
  onCredit: string;
  selectCustomer: string;
  newCustomer: string;
  customerName: string;
  customerPhone: string;
  completeSale: string;
  saleRecorded: string;
  saleRecordedSubtitle: string;
  nextCustomer: string;
  cartEmpty: string;
  cartEmptyHint: string;
  clearCart: string;
  recentItems: string;
  allItems: string;
  pricePerUnit: string;
  stockLeft: string;
  outOfStock: string;
  // Stock
  stockTitle: string;
  addItem: string;
  editItem: string;
  deleteItem: string;
  itemName: string;
  buyingPrice: string;
  sellingPrice: string;
  inStock: string;
  lowStockAlert: string;
  lowStockTab: string;
  allStockTab: string;
  quickAddStock: string;
  restocked: string;
  lowStockWarning: string;
  saveItem: string;
  noItemsYet: string;
  noItemsYetHint: string;
  // Credit
  creditTitle: string;
  totalCreditOwed: string;
  customersWithDebt: string;
  recordPayment: string;
  sendReminder: string;
  reminderMessage: string;
  whatsappReminder: string;
  paymentAmount: string;
  paymentSaved: string;
  paymentHistory: string;
  debtCleared: string;
  noCreditCustomers: string;
  noCreditHint: string;
  customerHistory: string;
  creditPurchases: string;
  // Reports
  reportsTitle: string;
  dailyView: string;
  weeklyView: string;
  monthlyView: string;
  totalSales: string;
  totalProfit: string;
  cashReceived: string;
  momoReceived: string;
  moneyOwed: string;
  topSelling: string;
  noSalesPeriod: string;
  expenses: string;
  addExpense: string;
  printReport: string;
  expenseCategory: string;
  expenseAmount: string;
  expenseNote: string;
  expenseSaved: string;
  categories: {
    rent: string;
    transport: string;
    restock: string;
    council_fee: string;
    helper_wage: string;
    other: string;
  };
  exportSummary: string;
  copiedToClipboard: string;
  // Subscription
  planTitle: string;
  trialBadge: string;
  daysRemaining: string;
  planExpired: string;
  planExpiredNotice: string;
  gracePeriodNotice: string;
  warningNotice: string;
  payNow: string;
  selectPlan: string;
  mobileMoneyPayment: string;
  enterMomoNumber: string;
  momoPromptInfo: string;
  testPaymentSuccess: string;
  existingDataSafe: string;
  // Auth
  loginTitle: string;
  loginSubtitle: string;
  phoneNumber: string;
  pin: string;
  shopName: string;
  logInBtn: string;
  registerBtn: string;
  switchRegister: string;
  switchLogin: string;
  logout: string;
  // Offline
  onlineSynced: string;
  offlineSaved: string;
  syncing: string;
  syncNow: string;
  // Common
  cancel: string;
  save: string;
  delete: string;
  confirm: string;
  close: string;
  adminTitle: string;
}

export const translations: Record<Language, Translations> = {
  en: {
    appName: 'Countup',
    tagline: 'Your Smart Sales Book',
    tabHome: 'Home',
    tabSell: 'Sell',
    tabStock: 'Stock',
    tabCredit: 'Credit',
    tabReports: 'Reports',
    quickSale: 'Quick Sale',
    searchItem: 'Search items',
    pickItems: 'Tap an item to add',
    qty: 'Qty',
    total: 'Total',
    paidNow: 'Paid Now',
    paidCash: 'Cash',
    paidMomo: 'Mobile Money',
    onCredit: 'Credit',
    selectCustomer: 'Customer',
    newCustomer: '+ New Customer',
    customerName: 'Customer name',
    customerPhone: 'Phone',
    completeSale: 'Save sale',
    saleRecorded: 'Sale saved!',
    saleRecordedSubtitle: 'Stock updated.',
    nextCustomer: 'Next Customer',
    cartEmpty: 'No items yet',
    cartEmptyHint: 'Tap an item to add',
    clearCart: 'Clear sale',
    recentItems: 'Popular items',
    allItems: 'All Items',
    pricePerUnit: 'Each',
    stockLeft: 'in stock',
    outOfStock: 'Out of stock',
    stockTitle: 'Stock',
    addItem: 'Add item',
    editItem: 'Edit item',
    deleteItem: 'Remove item',
    itemName: 'Item name',
    buyingPrice: 'Cost price',
    sellingPrice: 'Selling price',
    inStock: 'Quantity',
    lowStockAlert: 'Low stock alert',
    lowStockTab: 'Low stock',
    allStockTab: 'All items',
    quickAddStock: 'Add stock',
    restocked: 'Stock updated',
    lowStockWarning: 'Low stock!',
    saveItem: 'Save item',
    noItemsYet: 'No items yet',
    noItemsYetHint: 'Add your items and prices.',
    creditTitle: 'Credit book',
    totalCreditOwed: 'Money owed to you',
    customersWithDebt: 'Customers who owe',
    recordPayment: 'Record payment',
    sendReminder: 'Send reminder',
    reminderMessage: 'Reminder message',
    whatsappReminder: 'Open WhatsApp',
    paymentAmount: 'Amount paid',
    paymentSaved: 'Payment recorded',
    paymentHistory: 'Payment history',
    debtCleared: 'Paid up. Zero balance.',
    noCreditCustomers: 'No customers yet',
    noCreditHint: 'Credit sales show up here.',
    customerHistory: 'Customer Statement',
    creditPurchases: 'Credit Purchases',
    reportsTitle: 'Reports',
    dailyView: 'Today',
    weeklyView: 'This Week',
    monthlyView: 'This Month',
    totalSales: 'Sales',
    totalProfit: 'Net profit',
    cashReceived: 'Cash received',
    momoReceived: 'MoMo received',
    moneyOwed: 'Credit given',
    topSelling: 'Top items',
    noSalesPeriod: 'No sales in this period',
    expenses: 'Expenses',
    addExpense: 'Record expense',
    printReport: 'Print / PDF',
    expenseCategory: 'Category',
    expenseAmount: 'Amount',
    expenseNote: 'Note',
    expenseSaved: 'Expense saved',
    categories: {
      rent: 'Rent / Stall fee',
      transport: 'Transport / Fare',
      restock: 'Restock goods',
      council_fee: 'Council Levy / Market fee',
      helper_wage: 'Helper / Wages',
      other: 'Other expense',
    },
    exportSummary: 'Share / Export Summary',
    copiedToClipboard: 'Copied to clipboard!',
    planTitle: 'Your Subscription Plan',
    trialBadge: '14-Day Free Trial',
    daysRemaining: 'days remaining',
    planExpired: 'Plan Expired',
    planExpiredNotice: 'Your free trial or plan has ended. Upgrade to continue recording sales.',
    gracePeriodNotice: 'Your subscription is near expiry. Renew manually to avoid interruption.',
    warningNotice: 'Your plan will expire soon. Renew early to keep running smoothly.',
    payNow: 'Pay Now with Mobile Money',
    selectPlan: 'Select a Plan',
    mobileMoneyPayment: 'Pay via Mobile Money',
    enterMomoNumber: 'Mobile Money Number',
    momoPromptInfo: 'You will receive a prompt on your phone to enter your Mobile Money PIN.',
    testPaymentSuccess: 'Payment confirmed! Plan extended.',
    existingDataSafe: 'Your records and stock are always safe, viewable, and exportable.',
    loginTitle: 'Welcome to Countup',
    loginSubtitle: 'Fast sales & stock book for your kiosk',
    phoneNumber: 'Phone Number',
    pin: '4-Digit PIN',
    shopName: 'Shop / Kiosk Name',
    logInBtn: 'Log In to Shop',
    registerBtn: 'Create New Shop',
    switchRegister: 'New shop? Start 14-day free trial',
    switchLogin: 'Already have a shop? Log in here',
    logout: 'Log Out',
    onlineSynced: 'Online & Synced',
    offlineSaved: 'Saved to phone (Offline)',
    syncing: 'Syncing with cloud...',
    syncNow: 'Sync Now',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    confirm: 'Confirm',
    close: 'Close',
    adminTitle: 'Platform Owner Admin',
  },

  bem: {
    appName: 'Countup',
    tagline: 'Icitabo Cenu Ca Malonda',
    tabHome: 'Pakalamba',
    tabSell: 'Shitisheni',
    tabStock: 'Ifipe (Stock)',
    tabCredit: 'Amakongole',
    tabReports: 'Amalyashi',
    quickSale: 'Ukushitisha Nomba',
    searchItem: 'Fwayeni ifintu',
    pickItems: 'Tineni icintu ku kwongela',
    qty: 'Ubwingi',
    total: 'Pamo Yonse',
    paidNow: 'Alipila Nomba',
    paidCash: 'Cash',
    paidMomo: 'Mobile Money',
    onCredit: 'Kongole',
    selectCustomer: 'Umushita',
    newCustomer: '+ Umushita Upya',
    customerName: 'Ishina lya mushita',
    customerPhone: 'Foni',
    completeSale: 'Bikeni malonda',
    saleRecorded: 'Malonda yabikwa!',
    saleRecordedSubtitle: 'Ifipe fyacepako.',
    nextCustomer: 'Umushita Wakonkapo',
    cartEmpty: 'Tapali ifintu nomba',
    cartEmptyHint: 'Tineni icintu ku kwongela',
    clearCart: 'Fumyeni ifintu',
    recentItems: 'Ifintu ifishitishiwa sana',
    allItems: 'Fyonse Ifipe',
    pricePerUnit: 'Cila kamo',
    stockLeft: 'ifishelepo',
    outOfStock: 'Fyapwa',
    stockTitle: 'Ifipe',
    addItem: 'Ongeeni icintu',
    editItem: 'Aluleni icintu',
    deleteItem: 'Fumyeni icintu',
    itemName: 'Ishina lya cintu',
    buyingPrice: 'Umutengo wa kushitila',
    sellingPrice: 'Umutengo wa kushitisha',
    inStock: 'Ubwingi',
    lowStockAlert: 'Cishibilo ca stock',
    lowStockTab: 'Ifili pepi kupwa',
    allStockTab: 'Ifintu fyonse',
    quickAddStock: 'Ongeeni stock',
    restocked: 'Ifipe fyaongelwako',
    lowStockWarning: 'Ifipe fili pepi kupwa!',
    saveItem: 'Bikeni icintu',
    noItemsYet: 'Tapali ifintu nomba',
    noItemsYetHint: 'Ongeeni ifintu ne mitengo.',
    creditTitle: 'Icitabo ca makongole',
    totalCreditOwed: 'Indalama abashilipila',
    customersWithDebt: 'Abashita abakwetele',
    recordPayment: 'Bikeni ukulipila',
    sendReminder: 'Tumeni uthenga',
    reminderMessage: 'Uthenga wa kwibukisha',
    whatsappReminder: 'Isuleni WhatsApp',
    paymentAmount: 'Indalama shalipilwa',
    paymentSaved: 'Ndalama shalembwa',
    paymentHistory: 'Ifyo balipililepo',
    debtCleared: 'Kongole yapwa.',
    noCreditCustomers: 'Tapali abakongole',
    noCreditHint: 'Amalonda pa kongole yalolesha pano.',
    customerHistory: 'Amalyashi ya Mushita',
    creditPurchases: 'Ifyo Bashitile pa Kongole',
    reportsTitle: 'Amalyashi',
    dailyView: 'Lelo',
    weeklyView: 'Uno Mulungu',
    monthlyView: 'Uno Mweshi',
    totalSales: 'Amalonda',
    totalProfit: 'Bunonshi bwapamo',
    cashReceived: 'Cash ishapokelelwa',
    momoReceived: 'MoMo yapokelelwa',
    moneyOwed: 'Indalama pa kongole',
    topSelling: 'Ifintu ifishitishiwa',
    noSalesPeriod: 'Tapali amalonda pali ino nshita',
    expenses: 'Indalama shaonawilwe',
    addExpense: 'Lembeni amanko',
    printReport: 'Kusosa / PDF',
    expenseCategory: 'Ico Shaonawilweko',
    expenseAmount: 'Indalama',
    expenseNote: 'Ubulondoloshi',
    expenseSaved: 'Amanko yalembwa',
    categories: {
      rent: 'Lenti / Umutengo we Tenti',
      transport: 'Lole / Basi / Motoka',
      restock: 'Ukushita ifipe fipya',
      council_fee: 'Indalama sha Kansolo / Market fee',
      helper_wage: 'Malipilo ya Mwaice wa mu shopu',
      other: 'Fimbi ifyaonawilwe',
    },
    exportSummary: 'Tumeni Amalyashi',
    copiedToClipboard: 'Kwakopolwa bwino!',
    planTitle: 'Pulani ya Shopu Yenu',
    trialBadge: 'Inshiku 14 Sha Mahala',
    daysRemaining: 'inshiku shasheelepo',
    planExpired: 'Pulani Yapwa',
    planExpiredNotice: 'Inshiku sha mahala shapwa. Lipileni pakuti mukonkanye ukushitisha.',
    gracePeriodNotice: 'Inshiku sha lisense shili pepi kupwa. Lipileni pakuti tapabifiye.',
    warningNotice: 'Pulani yenu ili pepi kupwa. Mwibwelekesha.',
    payNow: 'Lipileni ne Mobile Money',
    selectPlan: 'Saleni Pulani',
    mobileMoneyPayment: 'Lipileni ne Mobile Money',
    enterMomoNumber: 'Nambala ya Foni ya MoMo',
    momoPromptInfo: 'Mukapokelela ubutumikishi pa foni pakwingisha PIN yenu.',
    testPaymentSuccess: 'Ndalama shapokelelwa! Pulani yaongelwako.',
    existingDataSafe: 'Ifipe ne fyalembwa fyenu fyakalilila fyasungwa bwino kabili tamwakafiluuse.',
    loginTitle: 'Mwapoleni ku Countup',
    loginSubtitle: 'Icitabo ca malonda ca bwangu bwangu',
    phoneNumber: 'Nambala ya Foni',
    pin: 'PIN ya Manambala 4',
    shopName: 'Ishina lye Shopu',
    logInBtn: 'Ingileni mu Shopu',
    registerBtn: 'Isuleni Shopu Ipya',
    switchRegister: 'Shopu ipya? Tampeni inshiku 14 sha mahala',
    switchLogin: 'Mwalikwata kale shopu? Ingileni pano',
    logout: 'Fumeni',
    onlineSynced: 'Pa Intaneti kabili Fyabikwa',
    offlineSaved: 'Fyasungwa pa foni (Tapali Neti)',
    syncing: 'Kulembwa kwi kumbi...',
    syncNow: 'Bikeni Nomba',
    cancel: 'Lekeni',
    save: 'Bikeni',
    delete: 'Fumyeni',
    confirm: 'Suminisheni',
    close: 'Isaleni',
    adminTitle: 'Umuwine wa Platform',
  },

  nya: {
    appName: 'Countup',
    tagline: 'Buku Lanu la Malonda',
    tabHome: 'Pakhomo',
    tabSell: 'Gulitsani',
    tabStock: 'Katundu (Stock)',
    tabCredit: 'Mangawa',
    tabReports: 'Malipoti',
    quickSale: 'Kugulitsa Pompano',
    searchItem: 'Sakani zinthu',
    pickItems: 'Dinani chinthu kuti muwonjezere',
    qty: 'Kuchuluka',
    total: 'Yonse Pamodzi',
    paidNow: 'Walipira Pompano',
    paidCash: 'Cash',
    paidMomo: 'Mobile Money',
    onCredit: 'Ngongole',
    selectCustomer: 'Kasitomala',
    newCustomer: '+ Kasitomala Watsopano',
    customerName: 'Dzina la kasitomala',
    customerPhone: 'Foni',
    completeSale: 'Sungani malonda',
    saleRecorded: 'Malonda asungidwa!',
    saleRecordedSubtitle: 'Katundu wachepa.',
    nextCustomer: 'Kasitomala Wotsatira',
    cartEmpty: 'Palibe zinthu',
    cartEmptyHint: 'Dinani chinthu kuti muwonjezere',
    clearCart: 'Chotsani malonda',
    recentItems: 'Zinthu zogulitsidwa',
    allItems: 'Katundu Yense',
    pricePerUnit: 'Chilichonse',
    stockLeft: 'zatsala',
    outOfStock: 'Zatha',
    stockTitle: 'Katundu',
    addItem: 'Onjezani chinthu',
    editItem: 'Sinthani chinthu',
    deleteItem: 'Chotsani chinthu',
    itemName: 'Dzina la chinthu',
    buyingPrice: 'Mtengo wogula',
    sellingPrice: 'Mtengo wogulitsa',
    inStock: 'Kuchuluka',
    lowStockAlert: 'Chenjezo la stock',
    lowStockTab: "Zatsala pang'ono",
    allStockTab: 'Zinthu zonse',
    quickAddStock: 'Onjezani stock',
    restocked: 'Katundu waonjezedwa',
    lowStockWarning: 'Zinthu zina zikutha!',
    saveItem: 'Sungani chinthu',
    noItemsYet: 'Palibe zinthu',
    noItemsYetHint: 'Onjezani zinthu ndi mitengo.',
    creditTitle: 'Buku la mangawa',
    totalCreditOwed: 'Ndalama zowakongolani',
    customersWithDebt: 'Makasitomala a mangawa',
    recordPayment: 'Lembani malipiro',
    sendReminder: 'Tumizani uthenga',
    reminderMessage: 'Uthenga wokumbutsa',
    whatsappReminder: 'Tsegulani WhatsApp',
    paymentAmount: 'Ndalama zolipiridwa',
    paymentSaved: 'Malipiro alembedwa',
    paymentHistory: 'Mbiri ya malipiro',
    debtCleared: 'Mangawa atha.',
    noCreditCustomers: 'Palibe makasitomala',
    noCreditHint: 'Malonda a ngawa amaoneka pano.',
    customerHistory: 'Mbiri ya Kasitomala',
    creditPurchases: 'Zinthu Zotengedwa pa Ngawa',
    reportsTitle: 'Malipoti',
    dailyView: 'Lero',
    weeklyView: 'Sabata Ino',
    monthlyView: 'Mwezi Uno',
    totalSales: 'Malonda',
    totalProfit: 'Phindu',
    cashReceived: 'Cash yolandiridwa',
    momoReceived: 'MoMo yolandiridwa',
    moneyOwed: 'Mangawa',
    topSelling: 'Zinthu zogulitsidwa',
    noSalesPeriod: 'Palibe malonda pano',
    expenses: 'Ndalama zogwiritsidwa',
    addExpense: 'Lembani ndalama',
    printReport: 'Kusindikiza / PDF',
    expenseCategory: 'Chifukwa',
    expenseAmount: 'Ndalama',
    expenseNote: 'Mawu',
    expenseSaved: 'Ndalama zalembedwa',
    categories: {
      rent: 'Lendi ya Shopu',
      transport: 'Mayendedwe / Fere',
      restock: 'Kukagula katundu watsopano',
      council_fee: 'Ndalama ya Khansolo / Msika',
      helper_wage: 'Malipiro a wothandiza',
      other: 'Zina ndi zina',
    },
    exportSummary: 'Gawani / Tumizani Lipoti',
    copiedToClipboard: 'Zatengedwa bwino!',
    planTitle: 'Dongosolo Lanu la Shopu',
    trialBadge: 'Masiku 14 a Zaulere',
    daysRemaining: 'masiku otsala',
    planExpired: 'Nthawi Yatha',
    planExpiredNotice: 'Masiku a zaulere atha. Lipirani kuti mupitirize kulemba malonda.',
    gracePeriodNotice: "Muli m'masiku achifundo. Lipirani mwamsanga.",
    warningNotice: "Dongosolo lanu latsala pang'ono kutha.",
    payNow: 'Lipirani ndi Mobile Money',
    selectPlan: 'Sankhani Dongosolo',
    mobileMoneyPayment: 'Lipirani ndi Mobile Money',
    enterMomoNumber: 'Nambala ya Foni ya MoMo',
    momoPromptInfo: 'Mudzamva uthenga pa foni yanu kuti mulowetse PIN yanu.',
    testPaymentSuccess: 'Malipiro alandiridwa! Nthawi yaonjezedwa.',
    existingDataSafe: 'Katundu wanu ndi mbiri zonse zili bwino ndipo sizidzachotsedwa.',
    loginTitle: 'Takulandirani ku Countup',
    loginSubtitle: 'Buku lachangu la malonda ndi katundu',
    phoneNumber: 'Nambala ya Foni',
    pin: 'PIN ya Manambala 4',
    shopName: 'Dzina la Shopu',
    logInBtn: 'Lowani mu Shopu',
    registerBtn: 'Pangani Shopu Yatsopano',
    switchRegister: 'Shopu yatsopano? Yambani masiku 14 a zaulere',
    switchLogin: 'Muli nayo kale? Lowani pano',
    logout: 'Tulukani',
    onlineSynced: 'Pa Intaneti & Zasungidwa',
    offlineSaved: 'Zasungidwa pa foni (Palibe Net)',
    syncing: 'Zikulembedwa mtambo...',
    syncNow: 'Sungani Tsopano',
    cancel: 'Lekani',
    save: 'Sungani',
    delete: 'Chotsani',
    confirm: 'Tsimikizani',
    close: 'Tsekani',
    adminTitle: 'Mwininyumba wa Pulatifomu',
  },
};
