// بيانات تجريبية (Mock) — منفصلة تمامًا عن مكوّنات الواجهة.
// لاحقًا يُستبدل كل تصدير هنا باستدعاء لمصدر البيانات الحقيقي في المنصة
// (الموظفون، المركبات، الفروع، إعدادات المنشأة، الطلبات السابقة، الميزانيات).
// لا توجد هنا أي بيانات حقيقية.

export const TODAY = '2026-12-03';

// المستخدمون التجريبيون ونطاق صلاحياتهم — لمحاكاة «مراعاة الصلاحيات» عند استدعاء البيانات.
export const USERS = [
  {
    id: 'u-hr',
    name: 'خالد السعيد',
    role: 'مدير الموارد البشرية',
    department: 'الموارد البشرية',
    scope: { employees: 'all', vehicles: 'all', establishment: true },
  },
  {
    id: 'u-ops',
    name: 'سلمان العتيبي',
    role: 'مدير قسم التشغيل',
    department: 'التشغيل',
    scope: { employees: 'department', vehicles: 'department', establishment: false },
  },
];

export const EMPLOYEES = [
  { id: 'e01', number: 'EMP-1004', name: 'محمد أحمد', nationality: 'مصر', isSaudi: false, department: 'التشغيل', title: 'مشرف تشغيل', iqama: { number: '2398451207', expiry: '2026-12-21' }, workPermitExpiry: '2026-12-21' },
  { id: 'e02', number: 'EMP-1011', name: 'رمضان عبدالحليم', nationality: 'مصر', isSaudi: false, department: 'التشغيل', title: 'سائق', iqama: { number: '2410387765', expiry: '2027-02-14' }, workPermitExpiry: '2027-02-14' },
  { id: 'e03', number: 'EMP-1015', name: 'أرشد محمود خان', nationality: 'باكستان', isSaudi: false, department: 'المستودعات', title: 'أمين مستودع', iqama: { number: '2387650912', expiry: '2026-11-18' }, workPermitExpiry: '2026-11-18' },
  { id: 'e04', number: 'EMP-1018', name: 'جوزيف ماثيو', nationality: 'الهند', isSaudi: false, department: 'المستودعات', title: 'عامل مستودع', iqama: { number: '2445019833', expiry: '2027-05-03' }, workPermitExpiry: '2027-05-03' },
  { id: 'e05', number: 'EMP-1022', name: 'رفيق الإسلام', nationality: 'بنغلاديش', isSaudi: false, department: 'التشغيل', title: 'فني صيانة', iqama: { number: '2456128740', expiry: '2027-01-09' }, workPermitExpiry: '2027-01-09' },
  { id: 'e06', number: 'EMP-1027', name: 'سامر يوسف الحلبي', nationality: 'سوريا', isSaudi: false, department: 'المبيعات', title: 'مندوب مبيعات', iqama: { number: '2376204518', expiry: '2027-08-26' }, workPermitExpiry: '2027-08-26' },
  { id: 'e07', number: 'EMP-1031', name: 'عمر خالد النجار', nationality: 'الأردن', isSaudi: false, department: 'المالية', title: 'محاسب', iqama: { number: '2391175604', expiry: '2027-03-30' }, workPermitExpiry: '2027-03-30' },
  { id: 'e08', number: 'EMP-1036', name: 'ماريا سانتوس', nationality: 'الفلبين', isSaudi: false, department: 'التسويق', title: 'مصممة جرافيك', iqama: { number: '2468830127', expiry: '2026-12-09' }, workPermitExpiry: '2026-12-09' },
  { id: 'e09', number: 'EMP-1040', name: 'إبراهيم آدم موسى', nationality: 'السودان', isSaudi: false, department: 'التشغيل', title: 'سائق', iqama: { number: '2402297381', expiry: '2027-06-15' }, workPermitExpiry: null },
  { id: 'e10', number: 'EMP-1043', name: 'أنور حسين', nationality: 'باكستان', isSaudi: false, department: 'المستودعات', title: 'سائق رافعة', iqama: { number: '2433906152', expiry: '2027-01-27' }, workPermitExpiry: '2027-01-27' },
  { id: 'e11', number: 'EMP-1047', name: 'سوريش كومار', nationality: 'الهند', isSaudi: false, department: 'التشغيل', title: 'كهربائي', iqama: { number: '2419764420', expiry: '2027-04-11' }, workPermitExpiry: '2027-04-11' },
  { id: 'e12', number: 'EMP-1052', name: 'ياسر عبدالفتاح', nationality: 'مصر', isSaudi: false, department: 'المبيعات', title: 'مشرف مبيعات', iqama: { number: '2381540096', expiry: '2027-09-19' }, workPermitExpiry: '2027-09-19' },
  { id: 'e13', number: 'EMP-1055', name: 'كمال الدين شريف', nationality: 'بنغلاديش', isSaudi: false, department: 'المستودعات', title: 'عامل مستودع', iqama: { number: '2461873305', expiry: '2026-12-30' }, workPermitExpiry: '2026-12-30' },
  { id: 'e14', number: 'EMP-1058', name: 'حسن علي اليمني', nationality: 'اليمن', isSaudi: false, department: 'التشغيل', title: 'سائق', iqama: { number: '2427615849', expiry: '2027-02-02' }, workPermitExpiry: '2027-02-02' },
  { id: 'e15', number: 'EMP-1061', name: 'نيلش باتيل', nationality: 'الهند', isSaudi: false, department: 'المالية', title: 'مدقق حسابات', iqama: { number: '2449308271', expiry: '2027-07-07' }, workPermitExpiry: '2027-07-07' },
  { id: 'e16', number: 'EMP-1064', name: 'طارق منصور', nationality: 'الأردن', isSaudi: false, department: 'التسويق', title: 'أخصائي تسويق', iqama: null, workPermitExpiry: null },
  { id: 'e17', number: 'EMP-1001', name: 'عبدالله فهد القحطاني', nationality: 'السعودية', isSaudi: true, department: 'الإدارة العليا', title: 'الرئيس التنفيذي', iqama: null, workPermitExpiry: null },
  { id: 'e18', number: 'EMP-1002', name: 'سلمان العتيبي', nationality: 'السعودية', isSaudi: true, department: 'التشغيل', title: 'مدير قسم التشغيل', iqama: null, workPermitExpiry: null },
  { id: 'e19', number: 'EMP-1003', name: 'نورة الدوسري', nationality: 'السعودية', isSaudi: true, department: 'المالية', title: 'مديرة الحسابات', iqama: null, workPermitExpiry: null },
  { id: 'e20', number: 'EMP-1007', name: 'فيصل الشهري', nationality: 'السعودية', isSaudi: true, department: 'المبيعات', title: 'مدير فرع حي الملقا', iqama: null, workPermitExpiry: null },
  { id: 'e21', number: 'EMP-1009', name: 'ريم الغامدي', nationality: 'السعودية', isSaudi: true, department: 'الموارد البشرية', title: 'أخصائية موارد بشرية', iqama: null, workPermitExpiry: null },
  { id: 'e22', number: 'EMP-1013', name: 'تركي المطيري', nationality: 'السعودية', isSaudi: true, department: 'التشغيل', title: 'منسق أسطول', iqama: null, workPermitExpiry: null },
  { id: 'e23', number: 'EMP-1020', name: 'هيا الزهراني', nationality: 'السعودية', isSaudi: true, department: 'المبيعات', title: 'مديرة فرع حي الملك فهد', iqama: null, workPermitExpiry: null },
  { id: 'e24', number: 'EMP-1025', name: 'ماجد الحربي', nationality: 'السعودية', isSaudi: true, department: 'المبيعات', title: 'مدير فرع حي اليرموك', iqama: null, workPermitExpiry: null },
  { id: 'e25', number: 'EMP-1033', name: 'بندر السبيعي', nationality: 'السعودية', isSaudi: true, department: 'المستودعات', title: 'مشرف مستودع', iqama: null, workPermitExpiry: null },
];

export const VEHICLES = [
  { id: 'v1', name: 'تويوتا هايس', maker: 'تويوتا', model: 'هايس', year: 2023, color: 'أبيض', plate: { digits: '4966', letters: 'ر س ب', lettersEn: 'B S R' }, department: 'التشغيل', driver: 'رمضان عبدالحليم' },
  { id: 'v2', name: 'هيونداي H1', maker: 'هيونداي', model: 'H1', year: 2022, color: 'فضي', plate: { digits: '7215', letters: 'ك ط د', lettersEn: 'D T K' }, department: 'التشغيل', driver: 'حسن علي اليمني' },
  { id: 'v3', name: 'إيسوزو NPR', maker: 'إيسوزو', model: 'NPR', year: 2021, color: 'أبيض', plate: { digits: '3381', letters: 'ن ع ص', lettersEn: 'X A N' }, department: 'المستودعات', driver: 'أنور حسين' },
  { id: 'v4', name: 'تويوتا هايلكس', maker: 'تويوتا', model: 'هايلكس', year: 2024, color: 'رمادي', plate: { digits: '1290', letters: 'أ ب ح', lettersEn: 'J B A' }, department: 'التشغيل', driver: 'إبراهيم آدم موسى' },
  { id: 'v5', name: 'نيسان صني', maker: 'نيسان', model: 'صني', year: 2023, color: 'أبيض', plate: { digits: '6047', letters: 'ل م ر', lettersEn: 'R M L' }, department: 'المبيعات', driver: 'سامر يوسف الحلبي' },
  { id: 'v6', name: 'فورد ترانزيت', maker: 'فورد', model: 'ترانزيت', year: 2022, color: 'أبيض', plate: { digits: '8823', letters: 'هـ و ي', lettersEn: 'Z U V' }, department: 'المستودعات', driver: 'كمال الدين شريف' },
  { id: 'v7', name: 'تويوتا كامري', maker: 'تويوتا', model: 'كامري', year: 2025, color: 'أسود', plate: { digits: '512', letters: 'ق د س', lettersEn: 'S D G' }, department: 'الإدارة العليا', driver: '—' },
  { id: 'v8', name: 'ميتسوبيشي كانتر', maker: 'ميتسوبيشي', model: 'كانتر', year: 2020, color: 'أبيض', plate: { digits: '2754', letters: 'ص ر ع', lettersEn: 'E R X' }, department: 'التشغيل', driver: 'رفيق الإسلام' },
];

// الفروع تُستدعى من بيانات المنصة — ليست مكتوبة داخل الواجهة.
export const BRANCHES = [
  { id: 'b1', name: 'فرع حي الملقا', city: 'الرياض', district: 'حي الملقا', municipality: 'أمانة منطقة الرياض', licence: '41029384756' },
  { id: 'b2', name: 'فرع حي الملك فهد', city: 'الرياض', district: 'حي الملك فهد', municipality: 'أمانة منطقة الرياض', licence: '41029388120' },
  { id: 'b3', name: 'فرع حي اليرموك', city: 'الرياض', district: 'حي اليرموك', municipality: 'أمانة منطقة الرياض', licence: '41029391547' },
];

// إعدادات المنشأة (تأتي من صفحة إعدادات المنشأة في المنصة).
export const ESTABLISHMENT = {
  name: 'شركة ذروة الصعود التجارية',
  gosiSubscription: '603 482 117',
  crNumber: '1010 778 452',
};

export const TRAFFIC_VIOLATION_ITEMS = [
  'تجاوز السرعة المحددة',
  'قطع الإشارة الضوئية',
  'الوقوف في مكان ممنوع',
  'انتهاء رخصة سير المركبة (الاستمارة)',
  'انتهاء التأمين على المركبة',
  'استخدام الجوال أثناء القيادة',
  'عدم ربط حزام الأمان',
  'انتهاء الفحص الفني الدوري',
];

export const MUNICIPAL_VIOLATION_ITEMS = [
  'عدم الالتزام باشتراطات النظافة',
  'لوحة إعلانية بدون ترخيص',
  'انتهاء رخصة النشاط التجاري (بلدي)',
  'إشغال الرصيف أو الممرات',
  'مخالفة الاشتراطات الصحية',
  'عدم تجديد شهادة السلامة',
];

// الإعدادات المعتمدة لكل قالب: المستفيد وطريقة الدفع وبند الميزانية.
// null = لا يوجد إعداد معتمد، فيُترك للمستخدم إكماله (لا نفترض بيانات).
export const TEMPLATE_CONFIG = {
  traffic:     { beneficiary: 'وزارة الداخلية — المرور (سداد)', paymentMethod: 'sadad', budgetLine: 'gov' },
  municipal:   { beneficiary: null, paymentMethod: 'sadad', budgetLine: 'gov' },
  residency:   { beneficiary: 'المديرية العامة للجوازات (سداد)', paymentMethod: 'sadad', budgetLine: 'hr-fees' },
  workPermits: { beneficiary: 'وزارة الموارد البشرية — منصة قوى', paymentMethod: null, budgetLine: 'hr-fees' },
  gosi:        { beneficiary: 'المؤسسة العامة للتأمينات الاجتماعية', paymentMethod: 'sadad', budgetLine: 'gosi' },
};

export const PAYMENT_METHODS = [
  { id: 'transfer', label: 'تحويل بنكي' },
  { id: 'sadad', label: 'سداد (رقم فاتورة)' },
  { id: 'card', label: 'بطاقة ساي فاي' },
  { id: 'topup', label: 'تغذية حساب' },
];

// بنود ميزانية قسم مقدّم الطلب (نظام الميزانيات الحالي — للعرض فقط).
export const BUDGET_LINES = [
  { id: 'gov', name: 'رسوم ومخالفات حكومية', year: 2026, total: 60000, reserved: 8650, spent: 41200 },
  { id: 'hr-fees', name: 'رسوم الإقامات ورخص العمل', year: 2026, total: 240000, reserved: 12400, spent: 196300 },
  { id: 'gosi', name: 'اشتراكات التأمينات الاجتماعية', year: 2026, total: 420000, reserved: 0, spent: 349800 },
  { id: 'general', name: 'مصروفات تشغيلية عامة', year: 2026, total: 90000, reserved: 5300, spent: 61750 },
];

// بطاقات العهدة النشطة للمستخدم (لمسار «شحن عهدة» الحالي).
export const CUSTODY_CARDS = [
  { id: 'c1', label: 'بطاقة ساي فاي — تنتهي بـ 4417', balance: 1240 },
  { id: 'c2', label: 'صندوق نثرية — الإدارة', balance: 380 },
];

// رحلة الاعتمادات الحالية لطلب الصرف — لا تتغيّر بحسب القالب.
export const APPROVAL_JOURNEY = [
  { n: 1, title: 'اعتماد المدير المباشر', sub: 'المدير المباشر لمقدّم الطلب' },
  { n: 2, title: 'رفع طلب الدفع', sub: 'مستخدم محدد' },
  { n: 3, title: 'تعميد مدير الحسابات', sub: 'مستخدم محدد' },
  { n: 4, title: 'اعتماد الرئيس التنفيذي', sub: 'قاعدة ديناميكية', dynamicMin: 5000 },
  { n: 5, title: 'تم التسديد', sub: 'مستخدم محدد' },
  { n: 6, title: 'تم التسديد', sub: 'مستخدم محدد' },
  { n: 7, title: 'تم التحويل عبر ساي فاي', sub: 'مستخدم محدد' },
  { n: 8, title: 'إيصالات', sub: 'مستخدم محدد' },
  { n: 9, title: 'إدخال في السيستم', sub: 'مستخدم محدد' },
  { n: 10, title: 'فواتير', sub: 'مستخدم محدد' },
  { n: 11, title: 'استلامات', sub: 'صلاحية' },
  { n: 12, title: 'تم إكمال العملية', sub: 'مستخدم محدد' },
];

// طلبات صرف سابقة — تُستخدم لكشف التكرار (رقم المخالفة، رقم السداد، شهر التأمينات).
export const PREVIOUS_REQUESTS = [
  { id: 'REQ-2026-0117', date: '2026-11-04', requester: 'تركي المطيري', template: 'traffic', title: 'سداد مخالفة مرورية – تويوتا هايس – لوحة 4966', amount: 300, status: 'تم التسديد', keys: { violationNumber: '9104452871' } },
  { id: 'REQ-2026-0122', date: '2026-11-12', requester: 'فيصل الشهري', template: 'municipal', title: 'سداد مخالفة بلدية – فرع حي الملقا', amount: 1000, status: 'بانتظار تعميد مدير الحسابات', keys: { violationNumber: 'BL-55102' } },
  { id: 'REQ-2026-0129', date: '2026-11-20', requester: 'ريم الغامدي', template: 'workPermits', title: 'سداد رخص العمل لعدد 6 موظفين', amount: 4800, status: 'تم إكمال العملية', keys: { paymentNumber: '7700192834' } },
  { id: 'REQ-2026-0133', date: '2026-11-28', requester: 'ريم الغامدي', template: 'gosi', title: 'سداد فاتورة التأمينات الاجتماعية – أكتوبر 2026', amount: 31840, status: 'تم التسديد', keys: { gosiPeriod: '2026-10', establishment: '603 482 117' } },
];

// كتالوج أنواع الطلبات في شاشة «النوع» (مختصر لأغراض النموذج).
export const REQUEST_CATEGORIES = ['الكل', 'الموارد البشرية', 'الشؤون الإدارية', 'القسم التقني', 'المالية', 'الدعم'];
export const REQUEST_TYPES = [
  { id: 'expense', category: 'المالية', title: 'طلب صرف (دفع أو عهدة)', desc: 'طلب دفع لمستفيد بتحويل بنكي، أو شحن بطاقة عهدتك. يُحجز المبلغ من بند ميزانية قسمك عند التقديم، ويُحسب صرفًا فعليًا عند التحويل أو الشحن، ويعود متاحًا إن رُفض الطلب أو أُلغي. بلا بند أو فوق المتاح يمر بمراحل الاستثناء.', meta: 'عادة خلال 5 أيام', tone: 'neutral', isNew: true },
  { id: 'budget', category: 'المالية', title: 'طلب الميزانية السنوية', desc: 'ميزانية القسم السنوية بنودًا وتوزيعًا شهريًا. تُرفع من صفحة «الميزانية» لا من هنا.', meta: 'عادة خلال 7 أيام', tone: 'orange' },
  { id: 'custody-close', category: 'المالية', title: 'طلب إقفال عهدة', desc: 'إقفال عهدة موظف عند انتهاء خدمته أو انتهاء الحاجة إليها. لا تُقفل والرصيد غير صفر. يظهر لمدراء الأقسام فقط.', meta: 'عادة خلال 3 أيام', tone: 'orange' },
  { id: 'custody-limit', category: 'المالية', title: 'طلب تعديل سقف عهدة', desc: 'رفع سقف عهدة موظف في قسمك أو خفضه. يظهر لمدراء الأقسام فقط.', meta: 'عادة خلال يومان', tone: 'neutral' },
  { id: 'custody-issue', category: 'المالية', title: 'طلب إصدار عهدة', desc: 'يطلبه مدير القسم لموظف في قسمه: بطاقة ساي فاي أو سلفة نقدية أو صندوق نثرية. يظهر لمدراء الأقسام فقط.', meta: 'عادة خلال 3 أيام', tone: 'violet' },
  { id: 'advance', category: 'الموارد البشرية', title: 'طلب سلفة موظف', desc: 'سلفة على الراتب تُسترد على أقساط شهرية بعد الاعتماد.', meta: 'عادة خلال 3 أيام', tone: 'orange' },
  { id: 'leave', category: 'الموارد البشرية', title: 'طلب إجازة', desc: 'إجازة سنوية أو اضطرارية أو مرضية، تُخصم من رصيدك في جسر.', meta: 'عادة خلال يومان', tone: 'neutral' },
  { id: 'bank', category: 'الموارد البشرية', title: 'طلب تغيير حساب بنكي', desc: 'تحديث الآيبان المعتمد لصرف الراتب. يتطلب شهادة آيبان.', meta: 'عادة خلال 3 أيام', tone: 'neutral' },
  { id: 'it', category: 'القسم التقني', title: 'طلب صلاحية نظام', desc: 'منح أو سحب صلاحية على أحد الأنظمة الداخلية.', meta: 'عادة خلال يوم', tone: 'neutral' },
  { id: 'admin', category: 'الشؤون الإدارية', title: 'طلب خطاب تعريف', desc: 'خطاب تعريف بالراتب أو بدونه موجّه لجهة محددة.', meta: 'عادة خلال يومان', tone: 'neutral' },
  { id: 'support', category: 'الدعم', title: 'بلاغ دعم فني', desc: 'مشكلة تقنية في جهاز أو حساب أو المنصة.', meta: 'عادة خلال يوم', tone: 'neutral' },
];
export const RECENT_TYPES = [
  { id: 'expense', label: 'طلب صرف (دفع أو عهدة)', dot: 'ink' },
  { id: 'advance', label: 'طلب سلفة موظف', dot: 'orange' },
  { id: 'leave', label: 'طلب إجازة', dot: 'orange' },
  { id: 'bank', label: 'طلب تغيير حساب بنكي', dot: 'ink' },
];
