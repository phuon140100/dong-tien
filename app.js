/* Dòng Tiền Của Tôi — app quản lý thu chi cá nhân, chạy hoàn toàn trên thiết bị. */
'use strict';

// ====================== DANH MỤC ======================
// flex = tỷ lệ có thể cắt giảm hợp lý (dùng khi lập kế hoạch tiết kiệm). fixed = chi cố định theo tháng.
const OUT_CATS = [
  { id: 'food', name: 'Ăn uống', icon: '🍜', flex: 0.15 },
  { id: 'coffee', name: 'Cà phê, ăn ngoài', icon: '☕', flex: 0.4 },
  { id: 'home', name: 'Nhà ở', icon: '🏠', flex: 0, fixed: true },
  { id: 'bills', name: 'Điện nước, mạng', icon: '💡', flex: 0.05, fixed: true },
  { id: 'move', name: 'Đi lại, xăng', icon: '⛽', flex: 0.1 },
  { id: 'shop', name: 'Mua sắm', icon: '🛍️', flex: 0.4 },
  { id: 'fun', name: 'Giải trí, du lịch', icon: '🎬', flex: 0.4 },
  { id: 'health', name: 'Sức khỏe', icon: '💊', flex: 0 },
  { id: 'study', name: 'Học tập', icon: '📚', flex: 0 },
  { id: 'family', name: 'Gia đình, con cái', icon: '👨‍👩‍👧', flex: 0 },
  { id: 'gift', name: 'Hiếu hỉ, quà', icon: '🎁', flex: 0.2 },
  { id: 'debt', name: 'Trả nợ, trả góp', icon: '💳', flex: 0, fixed: true },
  { id: 'misc', name: 'Chi lặt vặt', icon: '🪙', flex: 0.2 },
  { id: 'other', name: 'Chi khác', icon: '📦', flex: 0.25 }
];
const IN_CATS = [
  { id: 'salary', name: 'Lương', icon: '💼' },
  { id: 'bonus', name: 'Thưởng', icon: '🏆' },
  { id: 'side', name: 'Việc làm thêm', icon: '🧑‍💻' },
  { id: 'biz', name: 'Kinh doanh', icon: '🏪' },
  { id: 'interest', name: 'Lãi, đầu tư', icon: '📈' },
  { id: 'gifted', name: 'Được cho, tặng', icon: '🧧' },
  { id: 'otherin', name: 'Thu khác', icon: '💰' }
];
const catOf = (type, id) => {
  const list = type === 'in' ? IN_CATS : OUT_CATS;
  return list.find(c => c.id === id) || list[list.length - 1];
};
const GOAL_ICONS = ['🏍️', '🚗', '📱', '💻', '🏠', '✈️', '💍', '🎓', '🛟', '🎯'];

// ====================== LOẠI TÍCH GÓP ======================
const SAVE_KINDS = { cash: 'Tiền mặt', bank: 'Gửi ngân hàng', gold: 'Vàng', other: 'Khác' };
const MONEY_KINDS = ['cash', 'bank', 'other'];
// mã loại vàng của nguồn giá vang.today (giá tính theo 1 cây = 10 chỉ)
const GOLD_TYPES = { SJL1L10: 'Vàng miếng SJC', SJ9999: 'Nhẫn trơn SJC', PQHN24NTT: 'PNJ 24K', DOJINHTV: 'DOJI nữ trang', BT9999NTT: 'Bảo Tín 9999' };

// ====================== LƯU TRỮ ======================
// Mỗi lần sửa app: tăng số này (và CACHE trong sw.js) để chủ app biết điện thoại đã nhận bản mới.
const APP_VERSION = '12', APP_DATE = '29/11/2026';
const KEY = 'dongtien.v1';
const blank = () => ({ version: 1, opening: 0, hasOpening: false, anchor: null, tx: [], savings: [], plans: [], goalKinds: { cash: true, bank: true, gold: false, other: true }, recurring: [], budgets: {}, goals: [], lastBackup: null, demo: false });

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => (Number.isFinite(+v) ? Math.round(+v) : 0);
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const timeOf = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const safeId = s => (typeof s === 'string' && /^[\w-]{1,40}$/.test(s) ? s : uid());

// Làm sạch dữ liệu (kể cả khi nhập từ file sao lưu).
function normalize(d) {
  const s = blank();
  if (!d || typeof d !== 'object') return s;
  s.opening = num(d.opening);
  s.hasOpening = !!d.hasOpening;
  s.tx = (Array.isArray(d.tx) ? d.tx : []).filter(t => t && isDate(t.date) && num(t.amount) > 0).map(t => ({
    id: safeId(t.id), type: t.type === 'in' ? 'in' : 'out', amount: num(t.amount), cat: String(t.cat || ''),
    date: t.date, note: String(t.note || '').slice(0, 200), recurId: t.recurId ? safeId(t.recurId) : null, included: !!t.included, time: isTime(t.time) ? t.time : ''
  }));
  s.recurring = (Array.isArray(d.recurring) ? d.recurring : []).filter(r => r && num(r.amount) > 0).map(r => ({
    id: safeId(r.id), type: r.type === 'in' ? 'in' : 'out', amount: num(r.amount), cat: String(r.cat || ''),
    day: Math.min(31, Math.max(1, num(r.day) || 1)), note: String(r.note || '').slice(0, 100)
  }));
  s.savings = (Array.isArray(d.savings) ? d.savings : []).filter(e => e && isDate(e.date) && SAVE_KINDS[e.kind] &&
    (e.kind === 'gold' ? +e.qty > 0 && GOLD_TYPES[e.gold] : num(e.amount) > 0)).map(e => ({
    id: safeId(e.id), kind: e.kind, dir: e.dir === 'out' ? 'out' : 'in',
    amount: e.kind === 'gold' ? 0 : num(e.amount), qty: e.kind === 'gold' ? Math.round(+e.qty * 1000) / 1000 : 0, gold: e.kind === 'gold' ? e.gold : '',
    paid: Math.max(0, num(e.paid)), date: e.date, time: isTime(e.time) ? e.time : '', included: !!e.included,
    note: String(e.note || '').slice(0, 200), planId: e.planId ? safeId(e.planId) : null
  }));
  s.plans = (Array.isArray(d.plans) ? d.plans : []).filter(p => p && num(p.amount) > 0 && MONEY_KINDS.includes(p.kind)).map(p => ({
    id: safeId(p.id), kind: p.kind, amount: num(p.amount), day: Math.min(31, Math.max(1, num(p.day) || 1))
  }));
  for (const k in s.goalKinds) if (d.goalKinds && typeof d.goalKinds[k] === 'boolean') s.goalKinds[k] = d.goalKinds[k];
  for (const c of OUT_CATS) if (d.budgets && num(d.budgets[c.id]) > 0) s.budgets[c.id] = num(d.budgets[c.id]);
  s.goals = (Array.isArray(d.goals) ? d.goals : []).filter(g => g && num(g.target) > 0).map(g => ({
    id: safeId(g.id), name: String(g.name || 'Mục tiêu').slice(0, 60), icon: GOAL_ICONS.includes(g.icon) ? g.icon : '🎯',
    target: num(g.target), deadline: /^\d{4}-\d{2}$/.test(g.deadline) ? g.deadline : monthKey(new Date()),
    priority: [1, 2, 3].includes(+g.priority) ? +g.priority : 2, done: !!g.done,
    deposits: (Array.isArray(g.deposits) ? g.deposits : []).filter(x => x && isDate(x.date) && num(x.amount) !== 0)
      .map(x => ({ date: x.date, amount: num(x.amount) }))
  }));
  s.lastBackup = isDate(d.lastBackup) ? d.lastBackup : null;
  s.demo = !!d.demo;
  s.anchor = d.anchor && isDate(d.anchor.date) && Number.isFinite(+d.anchor.amount) ? { date: d.anchor.date, time: isTime(d.anchor.time) ? d.anchor.time : '', amount: num(d.anchor.amount) } : null;
  migrate(s);
  migrateDeposits(s);
  return recompute(s);
}

// ----- chốt số dư -----
// anchor = "lúc giờ G ngày X tôi đang có Y đồng". Khoản phát sinh trước lúc đó đã nằm trong Y:
// chỉ dùng để thống kê. Khoản từ lúc đó trở đi mới cộng/trừ. Số đầu kỳ được tính ngược từ Y.
// included = khoản đã có sẵn khi chốt (hoặc dữ liệu cũ chưa lưu giờ).
function covered(t, s = S) {
  const a = s.anchor;
  if (!a || t.date > a.date) return false;
  return t.date < a.date || !!t.included || (!!t.time && !!a.time && t.time < a.time);
}
// Dữ liệu bản cũ không lưu lúc chốt: "opening" chính là số đã gõ ở ô "Số tiền đang có",
// còn thời điểm lấy theo khoản được ghi sớm nhất (mã khoản chứa giờ tạo).
function migrate(s) {
  if (s.anchor || !s.hasOpening || s.demo) return;
  const made = s.tx.map(t => parseInt(t.id.slice(0, -5), 36)).filter(ms => ms > 17e11 && ms <= Date.now() + 864e5);
  const at = new Date(made.length ? Math.min(...made) : Date.now());
  s.anchor = { date: dateKey(at), time: timeOf(at), amount: s.opening };
  s.tx.forEach(t => { if (t.date === s.anchor.date) t.included = true; });
}
// Số đã "cất" ở mục tiêu (bản cũ) chuyển sang Tích góp, không mất.
function migrateDeposits(s) {
  for (const g of s.goals) {
    const total = g.deposits.reduce((a, x) => a + x.amount, 0);
    if (total > 0) s.savings.push({ id: uid(), kind: 'cash', dir: 'in', amount: total, qty: 0, gold: '', paid: total, date: dateKey(new Date()), time: timeOf(new Date()), included: false, note: 'Chuyển từ mục tiêu ' + g.name, planId: null });
    g.deposits = [];
  }
}
// Mọi thứ làm thay đổi "tiền đang sử dụng": thu, chi, và tiền chuyển qua lại với Tích góp.
function ledger(s) {
  return s.tx.map(t => ({ date: t.date, time: t.time, included: t.included, delta: t.type === 'in' ? t.amount : -t.amount }))
    .concat(s.savings.filter(e => e.paid > 0).map(e => ({ date: e.date, time: e.time, included: e.included, delta: e.dir === 'in' ? -e.paid : e.paid })));
}
function recompute(s) {
  if (s.anchor) s.opening = s.anchor.amount - ledger(s).reduce((a, e) => (covered(e, s) ? a + e.delta : a), 0);
  return s;
}
function setAnchor(amount) {
  const date = today();
  S.tx.concat(S.savings).forEach(t => { t.included = t.date === date; });
  S.anchor = { date, time: timeOf(new Date()), amount };
  S.hasOpening = true;
  recompute(S);
}

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return blank();
  try { return normalize(JSON.parse(raw)); }
  catch (e) {
    localStorage.setItem(KEY + '.broken', raw); // giữ lại bản hỏng để cứu dữ liệu
    return blank();
  }
}
function save() {
  recompute(S);
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { alert('Không lưu được dữ liệu: bộ nhớ trình duyệt đầy hoặc bị chặn. Hãy xuất file sao lưu ngay.'); }
}

// ====================== NGÀY & TIỀN ======================
const pad2 = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const monthKey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
const today = () => dateKey(new Date());
const thisMonth = () => today().slice(0, 7);
function addMonths(mk, n) { const [y, m] = mk.split('-').map(Number); return monthKey(new Date(y, m - 1 + n, 1)); }
function monthDiff(a, b) { const [ya, ma] = a.split('-').map(Number), [yb, mb] = b.split('-').map(Number); return (yb - ya) * 12 + (mb - ma); }
const daysIn = mk => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const monthName = mk => `Tháng ${+mk.slice(5)}/${mk.slice(0, 4)}`;
const monthShort = mk => `T${+mk.slice(5)}`;
const dayLabel = ds => {
  const [y, m, d] = ds.split('-').map(Number);
  const wd = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][new Date(y, m - 1, d).getDay()];
  return `${wd}, ${pad2(d)}/${pad2(m)}/${y}`;
};

const NF = new Intl.NumberFormat('vi-VN');
const dmy = ds => ds.split('-').reverse().join('/');
const money = v => (v < 0 ? '−' : '') + NF.format(Math.abs(Math.round(v))) + ' ₫';
const short = v => {
  const a = Math.abs(v), sg = v < 0 ? '−' : '';
  const f = x => String(Math.round(x * 10) / 10).replace('.', ',');
  if (a >= 1e9) return sg + f(a / 1e9) + ' tỷ';
  if (a >= 1e6) return sg + f(a / 1e6) + 'tr';
  if (a >= 1e3) return sg + Math.round(a / 1e3) + 'k';
  return sg + Math.round(a);
};
// Hiểu được: 1500000 · 1.500.000 · 500k · 15tr · 1,5tr · 1tr5 · 2 tỷ
function parseMoney(str) {
  let s = String(str || '').toLowerCase().replace(/\s|₫|đ$|vnd/g, '');
  let neg = false;
  if (s.startsWith('-') || s.startsWith('−')) { neg = true; s = s.slice(1); }
  const units = { k: 1e3, tr: 1e6, 'triệu': 1e6, trieu: 1e6, m: 1e6, 'tỷ': 1e9, 'tỉ': 1e9, ty: 1e9 };
  let v = NaN, m;
  if ((m = s.match(/^(\d+)(k|tr|triệu|trieu|m|tỷ|tỉ|ty)(\d+)$/))) v = (+m[1] + +('0.' + m[3])) * units[m[2]];
  else if ((m = s.match(/^(\d+(?:[.,]\d+)?)(k|tr|triệu|trieu|m|tỷ|tỉ|ty)$/))) v = +m[1].replace(',', '.') * units[m[2]];
  else if (/^\d+$/.test(s) || /^\d{1,3}([.,]\d{3})+$/.test(s)) v = +s.replace(/[.,]/g, '');
  return Number.isFinite(v) ? Math.round(neg ? -v : v) : NaN;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = (arr, f = x => x.amount) => arr.reduce((a, x) => a + f(x), 0);

// ====================== TÍNH TOÁN ======================
let GOLD = { at: 0, date: '', time: '', prices: {} };
let S = load();
GOLD = loadGold();

const signed = t => (t.type === 'in' ? t.amount : -t.amount);
const delta = e => e.delta;
const balanceNow = () => S.opening + sum(ledger(S).filter(e => e.date <= today()), delta);
// tiền chuyển từ "đang sử dụng" sang Tích góp trong khoảng ngày (âm = rút về)
const movedToSavings = (start, end) => sum(S.savings.filter(e => e.paid > 0 && e.date >= start && e.date <= end), e => (e.dir === 'in' ? e.paid : -e.paid));
const txOfMonth = (mk, maxDay = 31) => S.tx.filter(t => t.date.startsWith(mk) && +t.date.slice(8) <= maxDay);

function monthStat(mk, maxDay = 31) {
  const list = txOfMonth(mk, maxDay);
  const income = sum(list.filter(t => t.type === 'in'));
  const expense = sum(list.filter(t => t.type === 'out'));
  const byCat = {};
  for (const t of list) if (t.type === 'out') { const id = catOf('out', t.cat).id; byCat[id] = (byCat[id] || 0) + t.amount; }
  const opening = S.opening + sum(ledger(S).filter(e => e.date < mk + '-01'), delta);
  const moved = movedToSavings(mk + '-01', mk + '-31');
  return { mk, list, income, expense, net: income - expense, moved, opening, closing: opening + income - expense - moved, byCat };
}
const firstMonth = () => S.tx.concat(S.savings).reduce((m, t) => (t.date.slice(0, 7) < m ? t.date.slice(0, 7) : m), thisMonth());


// ---------------- Tích góp ----------------
const sgn = e => (e.dir === 'in' ? 1 : -1);
const upToToday = () => S.savings.filter(e => e.date <= today());
const moneyHeld = (kind, list = upToToday()) => sum(list.filter(e => e.kind === kind), e => sgn(e) * e.amount);
const goldHeld = (code, list = upToToday()) => Math.round(sum(list.filter(e => e.kind === 'gold' && e.gold === code), e => sgn(e) * e.qty) * 1000) / 1000;
// giá 1 chỉ; null khi chưa lấy được giá
const goldPrice = (code, side = 'buy') => (GOLD.prices[code] ? GOLD.prices[code][side] / 10 : null);
const goldValue = list => sum(Object.keys(GOLD_TYPES), c => Math.round(goldHeld(c, list) * (goldPrice(c) || 0)));
const kindValue = (kind, list = upToToday()) => (kind === 'gold' ? goldValue(list) : moneyHeld(kind, list));
const savingsTotal = (list = upToToday()) => sum(Object.keys(SAVE_KINDS), k => kindValue(k, list));
const goalPool = (list = upToToday()) => Math.max(0, sum(Object.keys(SAVE_KINDS).filter(k => S.goalKinds[k]), k => kindValue(k, list)));
const missingGoldPrice = () => Object.keys(GOLD_TYPES).some(c => goldHeld(c) > 0 && goldPrice(c) === null);
const pendingPlans = mk => S.plans.filter(p => !S.savings.some(e => e.planId === p.id && e.date.startsWith(mk)));
const sortedGoals = () => S.goals.filter(g => !g.done).sort((a, b) => a.priority - b.priority || a.deadline.localeCompare(b.deadline));
// Chia tiền tích góp cho mục tiêu: đủ mục tiêu ưu tiên cao rồi mới sang mục tiêu sau.
function allocate(pool) {
  const map = {};
  for (const g of sortedGoals()) { map[g.id] = Math.min(g.target, pool); pool -= map[g.id]; }
  return map;
}
const goalSaved = g => (g.done ? g.target : allocate(goalPool())[g.id] || 0);
const qtyText = q => {
  const f = x => String(Math.round(x * 1000) / 1000).replace('.', ',');
  if (q < 10) return f(q) + ' chỉ';
  const cay = Math.floor(q / 10), chi = Math.round((q - cay * 10) * 1000) / 1000;
  return cay + ' cây' + (chi ? ' ' + f(chi) + ' chỉ' : '');
};


// Dự báo chi cả tháng: khoản cố định giữ nguyên, khoản còn lại tính theo trung bình ngày.
function projectExpense(mk) {
  const st = monthStat(mk);
  if (mk !== thisMonth()) return st.expense;
  const day = new Date().getDate(), left = daysIn(mk) - day;
  const variable = sum(st.list.filter(t => t.type === 'out' && !t.recurId && !catOf('out', t.cat).fixed && t.date <= today()));
  const pendingFixed = sum(pendingRecurring(mk).filter(r => r.type === 'out'));
  return st.expense + pendingFixed + (day >= 5 ? Math.round(variable / day * left) : 0);
}
const pendingRecurring = mk => S.recurring.filter(r => !S.tx.some(t => t.recurId === r.id && t.date.startsWith(mk)));

// So sánh chi tiêu một tháng với tháng trước và trung bình 3 tháng trước.
function compare(mk, samePeriod) {
  const isCur = mk === thisMonth();
  const maxDay = samePeriod && isCur ? new Date().getDate() : 31;
  const cur = monthStat(mk);
  const prevKey = addMonths(mk, -1);
  const prev = monthStat(prevKey, maxDay);
  const histKeys = [1, 2, 3].map(i => addMonths(mk, -i)).filter(k => txOfMonth(k).some(t => t.type === 'out'));
  const hist = histKeys.map(k => monthStat(k, maxDay));
  const rows = OUT_CATS.map(c => {
    const now = cur.byCat[c.id] || 0, before = prev.byCat[c.id] || 0;
    const avg = hist.length ? Math.round(sum(hist, h => h.byCat[c.id] || 0) / hist.length) : 0;
    return { cat: c, now, before, avg, diff: now - before };
  }).filter(r => r.now || r.before).sort((a, b) => b.diff - a.diff || b.now - a.now);
  return { cur, prev, prevKey, rows, maxDay, hasPrev: prev.expense > 0, avgTotal: hist.length ? Math.round(sum(hist, h => h.expense) / hist.length) : 0, histN: hist.length };
}

// ====================== KẾ HOẠCH TIẾT KIỆM ======================
// Khả năng tiết kiệm = thu trung bình − chi trung bình của tối đa 3 tháng đã kết thúc.
function capacity() {
  const now = thisMonth();
  const past = [1, 2, 3].map(i => addMonths(now, -i)).filter(k => txOfMonth(k).length);
  const byCat = {};
  if (past.length) {
    const stats = past.map(k => monthStat(k));
    for (const c of OUT_CATS) byCat[c.id] = Math.round(sum(stats, s => s.byCat[c.id] || 0) / stats.length);
    const income = Math.round(sum(stats, s => s.income) / stats.length);
    const expense = Math.round(sum(stats, s => s.expense) / stats.length);
    return { income, expense, free: income - expense, byCat, months: past.length };
  }
  const st = monthStat(now);
  const recIn = sum(S.recurring.filter(r => r.type === 'in'));
  const income = Math.max(st.income, recIn);
  const expense = projectExpense(now);
  for (const c of OUT_CATS) byCat[c.id] = st.byCat[c.id] || 0;
  return { income, expense, free: income - expense, byCat, months: 0 };
}

function buildPlan() {
  const now = thisMonth();
  const cap = capacity();
  const nowMap = allocate(goalPool()), beforeMap = allocate(goalPool(S.savings.filter(e => e.date < now + '-01')));
  const goals = sortedGoals().map(g => {
    const saved = nowMap[g.id] || 0, remain = Math.max(0, g.target - saved);
    const thisDep = saved - (beforeMap[g.id] || 0);
    const left = monthDiff(now, g.deadline) + 1;
    const monthsLeft = Math.max(1, left);
    const need = Math.ceil((remain + Math.max(0, thisDep)) / monthsLeft / 1000) * 1000;
    return { g, saved, remain, thisDep, monthsLeft, overdue: left < 1 && remain > 0, need: remain ? need : 0 };
  });

  const totalNeed = sum(goals, x => x.need);
  const gap = Math.max(0, totalNeed - Math.max(0, cap.free));

  // Gợi ý cắt giảm: ưu tiên khoản linh hoạt lớn nhất, chỉ cắt vừa đủ phần thiếu.
  const cuts = [];
  let missing = gap;
  OUT_CATS.map(c => ({ cat: c, avg: cap.byCat[c.id] || 0, max: Math.floor((cap.byCat[c.id] || 0) * c.flex / 10000) * 10000 }))
    .filter(x => x.max > 0).sort((a, b) => b.max - a.max)
    .forEach(x => {
      if (missing <= 0) return;
      const cut = Math.min(x.max, Math.ceil(missing / 10000) * 10000);
      cuts.push({ cat: x.cat, avg: x.avg, cut, limit: x.avg - cut });
      missing -= cut;
    });
  const totalCut = sum(cuts, c => c.cut);

  // Chia số tiền tiết kiệm được cho từng mục tiêu theo thứ tự ưu tiên.
  let pool = Math.max(0, cap.free + totalCut);
  for (const x of goals) {
    x.alloc = Math.min(x.need, pool);
    pool -= x.alloc;
    x.etaMonths = x.remain === 0 ? 0 : x.alloc > 0 ? Math.ceil(x.remain / Math.min(x.alloc, x.remain)) : null;
    x.status = x.remain === 0 ? 'done' : x.alloc >= x.need ? (gap ? 'warn' : 'good') : 'bad';
  }
  return { cap, goals, totalNeed, gap, cuts, totalCut, shortfall: Math.max(0, gap - totalCut), spare: pool };
}

// ====================== NHẮC NHỞ ======================
function buildAlerts() {
  const out = [], mk = thisMonth(), day = new Date().getDate(), dim = daysIn(mk), left = dim - day + 1;
  const st = monthStat(mk);
  const add = (level, icon, text) => out.push({ level, icon, text });
  const bal = balanceNow();
  if (bal < 0) add('bad', '🚨', `Số dư đang âm <b>${money(bal)}</b>. Hãy kiểm tra lại số tiền ban đầu hoặc khoản thu chưa ghi.`);

  if (st.income > 0 && st.expense > st.income) add('bad', '🚨', `Tháng này đã chi <b>vượt thu ${money(st.expense - st.income)}</b>.`);
  else if (st.income > 0) {
    const proj = projectExpense(mk);
    if (proj > st.income) add('warn', '📈', `Với tốc độ này, cả tháng sẽ chi khoảng <b>${money(proj)}</b>, vượt thu nhập ${money(proj - st.income)}.`);
  }

  for (const c of OUT_CATS) {
    const lim = S.budgets[c.id]; if (!lim) continue;
    const v = st.byCat[c.id] || 0;
    if (v > lim) add('bad', c.icon, `<b>${c.name}</b> vượt ngân sách ${money(v - lim)} (đã chi ${money(v)} / ${money(lim)}). Hãy hạn chế tối đa khoản này đến hết tháng.`);
    else if (v >= lim * 0.8) add('warn', c.icon, `<b>${c.name}</b> đã dùng ${Math.round(v / lim * 100)}% ngân sách. Còn ${money(lim - v)} cho ${left} ngày, tức ${money((lim - v) / left)}/ngày.`);
  }

  const cmp = compare(mk, true);
  if (cmp.hasPrev) {
    cmp.rows.filter(r => r.diff >= 100000 && (!r.before || r.diff / r.before >= 0.1)).slice(0, 3).forEach(r => {
      const pct = r.before ? ` (+${Math.round(r.diff / r.before * 100)}%)` : ' (tháng trước chưa có)';
      add('warn', r.cat.icon, `<b>${r.cat.name}</b> nhiều hơn cùng kỳ tháng trước <b>${money(r.diff)}</b>${pct}.`);
    });
    const d = cmp.cur.expense - cmp.prev.expense;
    if (d < 0) add('good', '👏', `Tính đến hôm nay bạn chi <b>ít hơn ${money(-d)}</b> so với cùng kỳ tháng trước.`);
  }

  const plan = buildPlan();
  const dueGoals = sum(plan.goals, x => Math.max(0, x.alloc - x.thisDep));
  if (dueGoals > 0) add('info', '🎯', `Tháng này nên bỏ thêm <b>${money(dueGoals)}</b> vào Tích góp cho mục tiêu.`);
  plan.goals.filter(x => x.overdue).forEach(x => add('warn', x.g.icon, `Mục tiêu <b>${esc(x.g.name)}</b> đã quá hạn, còn thiếu ${money(x.remain)}.`));
  if (st.income > 0) {
    const free = st.income - st.expense - Math.max(0, st.moved) - dueGoals - sum(pendingRecurring(mk).filter(r => r.type === 'out'));
    if (free > 0) add('info', '🧮', `Từ nay đến cuối tháng nên chi tối đa <b>${money(free / left)}/ngày</b> (còn ${left} ngày).`);
    else add('warn', '🧮', `Phần thu nhập tháng này đã dùng hết (tính cả khoản cố định và mục tiêu). Hãy hạn chế chi thêm.`);
  } else if (S.tx.length) add('info', '💼', 'Tháng này chưa ghi khoản thu nào. Nhận lương thì nhớ nhập vào nhé.');

  if (S.tx.length && !S.tx.some(t => t.date >= dateKey(new Date(Date.now() - 3 * 864e5)))) add('info', '📝', 'Đã vài ngày chưa ghi chi tiêu. Bấm <b>Đối chiếu số dư</b> để cập nhật nhanh.');
  if (!S.demo && S.tx.length >= 10 && (!S.lastBackup || (Date.now() - new Date(S.lastBackup)) / 864e5 > 30))
    add('info', '💾', 'Hơn 30 ngày chưa sao lưu. Vào <b>Cài đặt → Sao lưu</b>.');
  const order = { bad: 0, warn: 1, good: 2, info: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

// ====================== BIỂU TƯỢNG (nét trắng trên ô màu, kiểu iOS) ======================
const GLYPHS = {
  food: ['#ff9500', '<path d="M7 3v6a2 2 0 0 0 4 0V3M9 11v10M17 21V3c-2.5 1.5-3.5 4.5-3.5 9H17"/>'],
  coffee: ['#a2845e', '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.500a2.500 2.500 0 0 1 0 5H16M8 3v3M12 3v3"/>'],
  home: ['#007aff', '<path d="M3.500 11 12 4l8.500 7M6 9.500V20h12V9.500M10 20v-5h4v5"/>'],
  bills: ['#ffab00', '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>'],
  move: ['#5856d6', '<path d="M5 17v2M19 17v2M4 17h16v-5l-2-5H6l-2 5zM4 12h16M7.500 14.500h.01M16.500 14.500h.01"/>'],
  shop: ['#ff2d55', '<path d="M5 8h14l-1 12H6zM9 10V7a3 3 0 0 1 6 0v3"/>'],
  fun: ['#af52de', '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v2M14 11v2M14 15v2"/>'],
  health: ['#ff3b30', '<path d="M12 20S3.500 15 3.500 9.200A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8.500 2.200C20.500 15 12 20 12 20z"/>'],
  study: ['#30b0c7', '<path d="M12 6C9 4 5 4 3 5v14c2-1 6-1 9 1 3-2 7-2 9-1V5c-2-1-6-1-9 1zm0 0v14"/>'],
  family: ['#34c759', '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 5a3 3 0 0 1 0 6M17 14c2.500.500 4 3 4 6"/>'],
  gift: ['#ff375f', '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7.500 6 7.500 4.500S10 3 12 7c2-4 4.500-4 4.500-2.500S15 7 12 7z"/>'],
  debt: ['#636366', '<rect x="3" y="6" width="18" height="12" rx="2.500"/><path d="M3 10h18M7 14.500h4"/>'],
  other: ['#8e8e93', '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>'],
  salary: ['#34c759', '<rect x="3" y="8" width="18" height="12" rx="2.500"/><path d="M8.500 8V5.500h7V8M3 13h18"/>'],
  bonus: ['#ff9500', '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H5c0 3 1 4.500 3.200 4.500M16 6h3c0 3-1 4.500-3.200 4.500M12 14v3M8 20h8M10 17h4v3"/>'],
  side: ['#007aff', '<path d="M5 6h14v10H5zM2.500 19h19"/>'],
  biz: ['#af52de', '<path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5"/>'],
  interest: ['#30b0c7', '<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>'],
  gifted: ['#ff3b30', '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="m4 7 8 6 8-6"/>'],
  otherin: ['#32ade6', '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>'],
  moto: ['#ff9500', '<circle cx="5.500" cy="16" r="3.500"/><circle cx="18.500" cy="16" r="3.500"/><path d="M5.500 16 9 10h6l3.500 6M9 16h4l3-6-1.500-4H12"/>'],
  phone: ['#5856d6', '<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>'],
  plane: ['#32ade6', '<path d="M21 3 3 10.500l7 3.500 3.500 7zM10 14 21 3"/>'],
  ring: ['#ff2d55', '<circle cx="12" cy="14.500" r="6"/><path d="M9.500 3h5L16 5.500l-4 3.500-4-3.500z"/>'],
  cap: ['#007aff', '<path d="m2 9 10-5 10 5-10 5zM6 11.500V16c3.500 3 8.500 3 12 0v-4.500M22 9v6"/>'],
  buoy: ['#ff3b30', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.500"/><path d="m5.600 5.600 3.900 3.900M14.500 14.500l3.900 3.900M18.400 5.600l-3.900 3.900M9.500 14.500l-3.900 3.900"/>'],
  target: ['#34c759', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'],
  misc: ['#00a8a0', '<circle cx="9" cy="9" r="5.500"/><path d="M14.500 8.700a5.500 5.500 0 1 1-5.800 5.800"/>'],
  sv_cash: ['#34c759', '<rect x="2.500" y="6" width="19" height="12" rx="2.500"/><circle cx="12" cy="12" r="2.800"/><path d="M6 12h.01M18 12h.01"/>'],
  sv_bank: ['#007aff', '<path d="M3 9.500 12 4l9 5.500zM5.500 10v7M10 10v7M14 10v7M18.500 10v7M3 20h18"/>'],
  sv_gold: ['#d99a00', '<path d="M8.500 6h7l1.500 5H7zM3.500 13h7l1.500 5H2zM13.500 13h7l1.500 5H12z"/>'],
  sv_other: ['#af52de', '<path d="M5 8h14v11H5zM3.500 5h17v3h-17zM10 12h4"/>'],
  list: ['#8e8e93', '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>']
};
// Dữ liệu mục tiêu vẫn lưu mã cũ, ở đây chỉ đổi sang hình vẽ.
const GOAL_GLYPH = { '🏍️': 'moto', '🚗': 'move', '📱': 'phone', '💻': 'side', '🏠': 'home', '✈️': 'plane', '💍': 'ring', '🎓': 'cap', '🛟': 'buoy', '🎯': 'target' };
function tile(name) {
  const [color, path] = GLYPHS[name] || GLYPHS.other;
  return '<span class="ico" style="--c:' + color + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg></span>';
}
const goalTile = icon => tile(GOAL_GLYPH[icon] || 'target');

// ====================== SÁNG / TỐI ======================
const THEME_KEY = 'dongtien.theme';
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const themeChoice = () => { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; } };
function applyTheme() {
  const c = themeChoice(), dark = c === 'dark' || (c === 'auto' && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#000000' : '#f2f2f7';
  const btn = document.querySelector('#themeBtn');
  btn.setAttribute('aria-label', dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
}
function setTheme(c) {
  try { localStorage.setItem(THEME_KEY, c); } catch (e) { /* vẫn đổi cho phiên này */ }
  document.documentElement.classList.add('theming');
  applyTheme();
  setTimeout(() => document.documentElement.classList.remove('theming'), 400);
}

// ====================== HIỆU ỨNG ======================
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let animateNext = true;
const segFrom = {};
// Thanh chọn kiểu iOS: miếng trắng trượt từ vị trí cũ sang vị trí mới.
function segmented(key, act, options, value) {
  const i = Math.max(0, options.findIndex(o => o[0] === value));
  const from = key in segFrom ? segFrom[key] : i;
  segFrom[key] = i;
  return '<div class="seg slide" style="--n:' + options.length + ';--i:' + i + ';--from:' + from + '">' +
    options.map(([v, l]) => '<button data-act="' + act + '" data-v="' + v + '" class="' + (v === value ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
}
let countFrame = 0, countTimer = 0;
function countUp(el, to) {
  cancelAnimationFrame(countFrame); clearTimeout(countTimer);
  if (!el || reduceMotion() || document.hidden) return;
  const start = performance.now(), dur = 900;
  const step = t => {
    const p = Math.min(1, Math.max(0, (t - start) / dur));
    el.textContent = money(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) countFrame = requestAnimationFrame(step);
  };
  el.textContent = money(0);
  countFrame = requestAnimationFrame(step);
  // phòng khi trình duyệt tạm dừng khung hình: luôn kết thúc ở số đúng
  countTimer = setTimeout(() => { cancelAnimationFrame(countFrame); el.textContent = money(to); }, dur + 150);
}

// ====================== KỲ XEM (tuần / tháng / năm / tất cả) ======================
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (ds, n) => { const d = parseDate(ds); d.setDate(d.getDate() + n); return dateKey(d); };
const dayDiff = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 864e5);
const dm = ds => `${+ds.slice(8)}/${+ds.slice(5, 7)}`;
const monthEnd = mk => `${mk}-${pad2(daysIn(mk))}`;
const monthBucket = (mk, label) => ({ start: mk + '-01', end: monthEnd(mk), label, long: monthName(mk) });

const PERIODS = { week: 'Tuần', month: 'Tháng', year: 'Năm', all: 'Tất cả' };
const PREV_NAME = { week: 'tuần trước', month: 'tháng trước', year: 'năm trước' };

function getRange(period, anchor) {
  const buckets = [];
  let title;
  if (period === 'week') {
    const mon = addDays(anchor, -((parseDate(anchor).getDay() + 6) % 7));
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i);
      buckets.push({ start: d, end: d, label: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][i], long: dayLabel(d) });
    }
    title = `${dm(mon)} – ${dm(addDays(mon, 6))}/${addDays(mon, 6).slice(0, 4)}`;
  } else if (period === 'month') {
    const mk = anchor.slice(0, 7), n = daysIn(mk);
    for (let d = 1; d <= n; d += 7) {
      const e = Math.min(n, d + 6);
      buckets.push({ start: `${mk}-${pad2(d)}`, end: `${mk}-${pad2(e)}`, label: d === e ? `${d}` : `${d}–${e}`, long: `Ngày ${d}${d === e ? '' : '–' + e}/${+mk.slice(5)}` });
    }
    title = monthName(mk);
  } else if (period === 'year') {
    const y = anchor.slice(0, 4);
    for (let m = 1; m <= 12; m++) buckets.push(monthBucket(`${y}-${pad2(m)}`, `T${m}`));
    title = 'Năm ' + y;
  } else {
    const first = firstMonth(), now = thisMonth();
    const last = S.tx.reduce((m, t) => (t.date.slice(0, 7) > m ? t.date.slice(0, 7) : m), now);
    const span = monthDiff(first, last) + 1;
    if (span <= 12) for (let i = 0; i < span; i++) { const mk = addMonths(first, i); buckets.push(monthBucket(mk, monthShort(mk))); }
    else for (let y = +first.slice(0, 4); y <= +last.slice(0, 4); y++) buckets.push({ start: `${y}-01-01`, end: `${y}-12-31`, label: `${y}`, long: 'Năm ' + y });
    title = 'Toàn bộ thời gian';
  }
  return { period, title, buckets, start: buckets[0].start, end: buckets[buckets.length - 1].end };
}
function shiftAnchor(period, anchor, n) {
  if (period === 'week') return addDays(anchor, 7 * n);
  if (period === 'month') return addMonths(anchor.slice(0, 7), n) + '-01';
  return `${+anchor.slice(0, 4) + n}-01-01`;
}
function rangeStat(start, end) {
  const list = S.tx.filter(t => t.date >= start && t.date <= end);
  const income = sum(list.filter(t => t.type === 'in'));
  const expense = sum(list.filter(t => t.type === 'out'));
  const byCat = {};
  for (const t of list) if (t.type === 'out') { const id = catOf('out', t.cat).id; byCat[id] = (byCat[id] || 0) + t.amount; }
  const opening = S.opening + sum(ledger(S).filter(e => e.date < start), delta);
  const moved = movedToSavings(start, end);
  return { start, end, income, expense, net: income - expense, moved, opening, closing: opening + income - expense - moved, byCat };
}
// Kỳ trước để so sánh. Nếu kỳ đang xem chưa kết thúc thì chỉ so cùng số ngày đã qua.
function previousStat(range) {
  if (range.period === 'all') return null;
  const anchor = shiftAnchor(range.period, range.start, -1);
  const prev = getRange(range.period, anchor);
  let end = prev.end;
  const now = today();
  const partial = now >= range.start && now < range.end;
  if (partial) {
    let cut;
    if (range.period === 'week') cut = addDays(prev.start, dayDiff(range.start, now));
    else if (range.period === 'month') { const mk = prev.start.slice(0, 7); cut = `${mk}-${pad2(Math.min(+now.slice(8), daysIn(mk)))}`; }
    else { const mk = `${prev.start.slice(0, 4)}-${now.slice(5, 7)}`; cut = `${mk}-${pad2(Math.min(+now.slice(8), daysIn(mk)))}`; }
    if (cut < end) end = cut;
  }
  return { ...rangeStat(prev.start, end), partial };
}

// ====================== BIỂU ĐỒ DÒNG TIỀN ======================
// Một biểu đồ, chung trục thời gian: phần trên là số dư, phần dưới là tiền vào (lên) và tiền ra (xuống).
function flowData(range) {
  const first = S.tx.concat(S.savings).reduce((m, t) => (t.date < m ? t.date : m), today());
  const now = today();
  return range.buckets.map(b => {
    const st = rangeStat(b.start, b.end);
    return { ...b, income: st.income, expense: st.expense, balance: b.start > now || b.end < first ? null : st.closing };
  });
}
function flowChart(data, sel, animate) {
  const W = 360, L = 6, R = 6, n = data.length, slot = (W - L - R) / n;
  const cx = i => L + slot * i + slot / 2;
  const balTop = 30, balBot = 86;
  const bals = data.filter(d => d.balance !== null).map(d => d.balance);
  const max = bals.length ? Math.max(...bals) : 0, min = bals.length ? Math.min(...bals) : 0;
  // đệm ít nhất 15% giá trị để thay đổi nhỏ không bị phóng đại
  const pad = Math.max((max - min) * 0.2, Math.max(Math.abs(max), Math.abs(min)) * 0.15, 1);
  const hi = max + pad, lo = min - pad;
  const by = v => balBot - (v - lo) / (hi - lo) * (balBot - balTop);

  const sep = 104, barTop = 134, barH = 108;
  const maxIn = Math.max(0, ...data.map(d => d.income)), maxOut = Math.max(0, ...data.map(d => d.expense));
  const unit = barH / (maxIn + maxOut || 1);
  const zero = maxIn + maxOut ? barTop + maxIn * unit : barTop + barH / 2;
  const bw = Math.min(22, slot * 0.56);

  // cột bo tròn ở đầu dữ liệu, phẳng ở đường 0
  const bar = (i, v, dir, color) => {
    if (!v) return '';
    const h = Math.max(2, v * unit), r = Math.min(4, h, bw / 2), x = cx(i) - bw / 2, y0 = zero - dir, y1 = y0 - dir * h;
    return `<path class="bar" d="M${x},${y0}V${y1 + dir * r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 + dir * r}V${y0}Z" style="fill:${color};transform-origin:0 ${zero}px;animation-delay:${150 + i * (480 / n)}ms"/>`;
  };

  let s = '';
  s += '<defs><linearGradient id="balfill" x1="0" y1="0" x2="0" y2="1"><stop class="g0" offset="0"/><stop class="g1" offset="1"/></linearGradient></defs>';
  if (sel >= 0) {
    const guide = (y1, y2) => `<line class="guide" x1="${cx(sel)}" x2="${cx(sel)}" y1="${y1}" y2="${y2}"/>`;
    s += guide(balTop - 6, balBot) + guide(barTop - 4, barTop + barH + 4);
    s += `<rect class="xpill" x="${cx(sel) - Math.min(23, slot / 2)}" y="${barTop + barH + 10}" width="${Math.min(46, slot)}" height="17" rx="8.5"/>`;
  }
  s += `<line class="sep" x1="${L}" x2="${W - R}" y1="${sep}" y2="${sep}"/><text x="${L}" y="12">SỐ DƯ</text><text x="${L}" y="${sep + 18}">TIỀN VÀO / RA</text>`;
  const pts = data.map((d, i) => (d.balance === null ? null : [cx(i), by(d.balance)])).filter(Boolean);
  if (pts.length > 1) {
    const line = pts.map(p => p.join(',')).join(' ');
    s += `<polygon class="area" points="${pts[0][0]},${balBot} ${line} ${pts[pts.length - 1][0]},${balBot}"/><polyline class="balline" pathLength="1" points="${line}"/>`;
  }
  data.forEach((d, i) => {
    if (d.balance !== null && (i === sel || pts.length === 1)) s += `<circle class="dot" cx="${cx(i)}" cy="${by(d.balance)}" r="4.5"/>`;
    s += bar(i, d.income, 1, 'var(--in)') + bar(i, d.expense, -1, 'var(--out)');
  });
  s += `<line class="zero" x1="${L}" x2="${W - R}" y1="${zero}" y2="${zero}"/>`;
  data.forEach((d, i) => {
    s += `<text class="x ${i === sel ? 'on' : ''}" x="${cx(i)}" y="${barTop + barH + 22}" text-anchor="middle">${d.label}</text>`;
    s += `<rect class="hit" data-act="pick" data-v="${i}" x="${L + slot * i}" y="0" width="${slot}" height="${barTop + barH + 30}"><title>${d.long}: thu ${money(d.income)}, chi ${money(d.expense)}${d.balance === null ? '' : ', còn ' + money(d.balance)}</title></rect>`;
  });
  return `<svg class="flow${animate ? ' anim' : ''}" viewBox="0 0 ${W} ${barTop + barH + 30}" role="img" aria-label="Biểu đồ dòng tiền">${s}</svg>`;
}

// ====================== GIAO DIỆN ======================
const $ = sel => document.querySelector(sel);
const view = $('#view');
let tab = 'home', curMonth = thisMonth(), txFilter = 'all';
let period = 'month', anchor = today(), picked = null, allAlerts = false, allCats = false;

const monthNav = () => `<div class="stepper"><button data-act="month" data-v="-1" aria-label="Tháng trước">‹</button><b>${monthName(curMonth)}</b><button data-act="month" data-v="1" aria-label="Tháng sau">›</button></div>`;
const empty = (e, t) => `<div class="empty">${tile(e)}<p>${t}</p></div>`;
const kpis = (a, b, c) => `<div class="kpis">${[a, b, c].map(([l, v, cls, dot]) => `<div><span>${dot ? `<i class="${dot}"></i>` : ''}${l}</span><b class="${cls || ''}">${v}</b></div>`).join('')}</div>`;

function txItem(t) {
  const c = catOf(t.type, t.cat);
  return `<div class="item tap" data-act="editTx" data-id="${t.id}">${tile(c.id)}
    <div class="main"><div class="t">${c.name}</div><div class="s">${[esc(t.note) || (t.recurId ? 'Khoản cố định' : ''), S.anchor && t.date === S.anchor.date && covered(t) ? 'đã tính trong số dư' : ''].filter(Boolean).join(' · ')}</div></div>
    <div class="amt ${t.type === 'in' ? 'in' : ''}">${t.type === 'in' ? '+' : '−'}${NF.format(t.amount)}</div></div>`;
}

// tiền đi/về giữa "đang sử dụng" và Tích góp (không tính là thu hay chi)
function moveItem(e) {
  return `<div class="item tap" data-act="editSaving" data-id="${e.id}">${tile('sv_' + e.kind)}
    <div class="main"><div class="t">${e.dir === 'in' ? 'Bỏ vào tích góp' : 'Rút từ tích góp'}</div><div class="s">${[SAVE_KINDS[e.kind], esc(e.note), S.anchor && e.date === S.anchor.date && covered(e) ? 'đã tính trong số dư' : ''].filter(Boolean).join(' · ')}</div></div>
    <div class="amt muted">${e.dir === 'in' ? '−' : '+'}${NF.format(e.paid)}</div></div>`;
}

function flowCard() {
  const range = getRange(period, anchor);
  const data = flowData(range);
  const now = today();
  let sel = picked;
  if (sel === null || sel >= data.length) {
    sel = data.findIndex(d => now >= d.start && now <= d.end);
    if (sel < 0) data.forEach((d, i) => { if (d.income || d.expense) sel = i; });
    if (sel < 0) sel = 0;
  }
  const d = data[sel], st = rangeStat(range.start, range.end), prev = previousStat(range);
  const current = now >= range.start && now <= range.end;

  let h = `<section class="card">${segmented('period', 'period', Object.entries(PERIODS), period)}`;
  h += period === 'all' ? `<div class="stepper"><b>${range.title}</b></div>`
    : `<div class="stepper"><button data-act="shift" data-v="-1" aria-label="Kỳ trước">‹</button><b>${range.title}</b><button data-act="shift" data-v="1" aria-label="Kỳ sau">›</button></div>`;
  h += kpis(['Thu', money(st.income), '', 'in'], ['Chi', money(st.expense), '', 'out'], [st.net >= 0 ? 'Dư' : 'Thiếu', money(st.net), st.net < 0 ? 'bad' : '']);
  h += flowChart(data, sel, animating);
  h += `<div class="readout"><b>${d.long}</b><span><i class="in"></i>Thu ${money(d.income)}</span><span><i class="out"></i>Chi ${money(d.expense)}</span><span><i class="bal"></i>${d.balance === null ? 'chưa có số liệu' : 'Còn ' + money(d.balance)}</span></div>`;
  h += `<div class="carry"><div><span>Đang dùng đầu kỳ</span><b>${money(st.opening)}</b></div><em>→</em><div><span>${current || range.start > now || period === 'all' ? 'Còn lại (tạm tính)' : 'Chốt còn lại'}</span><b>${money(st.closing)}</b></div></div>`;
  if (st.moved) h += `<div class="between small saved"><span>${st.moved > 0 ? 'Đã bỏ vào tích góp trong kỳ' : 'Đã rút từ tích góp trong kỳ'}</span><b>${money(Math.abs(st.moved))}</b></div>`;
  if (prev && prev.expense > 0) {
    const diff = st.expense - prev.expense;
    h += `<div class="note ${diff > 0 ? 'warn' : 'good'}">${diff === 0 ? 'Chi bằng' : `Chi <b>${diff > 0 ? 'nhiều hơn' : 'ít hơn'} ${money(Math.abs(diff))}</b> (${Math.round(Math.abs(diff) / prev.expense * 100)}%) so với`} ${prev.partial ? 'cùng kỳ ' : ''}${PREV_NAME[period]}.</div>`;
  }
  h += `<details data-keep="table"><summary>Xem bảng số</summary><table class="tbl"><tr><th></th><th>Thu</th><th>Chi</th><th>Còn lại</th></tr>${
    data.filter(x => x.balance !== null).map(x => `<tr><td>${period === 'year' || period === 'all' ? x.long.replace(/\/\d{4}$/, '') : period === 'week' ? x.label : x.label}</td><td>${short(x.income)}</td><td>${short(x.expense)}</td><td><b>${short(x.balance)}</b></td></tr>`).join('')
  }</table></details></section>`;
  return h + categoryCard(range, st, prev);
}

function categoryCard(range, st, prev) {
  const rows = OUT_CATS.map(c => ({ c, now: st.byCat[c.id] || 0, before: prev ? prev.byCat[c.id] || 0 : 0 }))
    .filter(r => r.now || r.before).sort((a, b) => b.now - a.now || b.before - a.before);
  if (!rows.length) return '';
  const shown = allCats ? rows : rows.slice(0, 4);
  let h = `<section class="card"><div class="head"><h3>Chi vào đâu</h3>${prev && prev.expense ? `<span>so với ${PREV_NAME[range.period]}</span>` : ''}</div>`;
  h += shown.map(r => {
    const diff = r.now - r.before, lim = range.period === 'month' && S.budgets[r.c.id];
    const delta = !prev || !prev.expense || !diff ? '' : `<span class="delta ${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'} ${short(Math.abs(diff))}</span>`;
    return `<div class="item">${tile(r.c.id)}<div class="main"><div class="t">${r.c.name}</div>
      <div class="s">${st.expense ? Math.round(r.now / st.expense * 100) : 0}% tổng chi${lim ? ` · <span class="${r.now > lim ? 'bad' : ''}">trần ${short(lim)}</span>` : ''}</div></div>
      <div class="right"><div class="amt">${money(r.now)}</div>${delta}</div></div>`;
  }).join('');
  if (rows.length > 4) h += `<button class="link" data-act="toggleCats">${allCats ? 'Thu gọn' : `Xem tất cả ${rows.length} khoản`}</button>`;
  return h + '</section>';
}

function renderHome() {
  const bal = balanceNow(), saved = savingsTotal();
  let h = '';
  if (S.demo) h += `<div class="demo"><span>Đang xem <b>dữ liệu mẫu</b></span><button class="btn sm" data-act="clearDemo">Bắt đầu thật</button></div>`;
  h += `<section class="balance"><div class="lbl">Tổng tiền</div>
    <div class="big" id="balance">${money(bal + saved)}</div>
    <div class="wallets">
      <button data-act="setBalance"><span>Đang sử dụng <em>Sửa</em></span><b class="${bal < 0 ? 'bad' : ''}">${money(bal)}</b></button>
      <button data-act="goSave"><span>Tích góp <em>›</em></span><b>${money(saved)}</b></button>
    </div>
    ${missingGoldPrice() ? '<div class="since">Chưa lấy được giá vàng nên chưa tính phần vàng.</div>' : ''}</section>`;
  if (!S.hasOpening && !S.tx.length && !S.savings.length) {
    return h + `<section class="card"><h3>Bắt đầu trong 1 phút</h3>
      <p class="muted">Nhập số tiền bạn đang có, sau đó ghi thu chi hằng ngày bằng nút <b>+</b>.</p>
      <div class="row"><button class="btn primary" data-act="setBalance">Nhập số tiền đang có</button><button class="btn" data-act="demo">Xem dữ liệu mẫu</button></div></section>`;
  }

  h += `<div class="quickbar">${presetChips()}${S.hasOpening ? '<button class="link" data-act="reconcile">Đối chiếu số dư</button>' : ''}</div>`;

  const due = pendingRecurring(thisMonth()), duePlans = pendingPlans(thisMonth());
  if (due.length || duePlans.length) {
    h += `<section class="card"><div class="head"><h3>Chờ ghi tháng này</h3></div>` + due.map(r => {
      const c = catOf(r.type, r.cat);
      return `<div class="item">${tile(c.id)}<div class="main"><div class="t">${esc(r.note) || c.name}</div><div class="s">Ngày ${r.day} · ${r.type === 'in' ? '+' : '−'}${money(r.amount)}</div></div>
        <button class="btn sm" data-act="applyRec" data-id="${r.id}">${r.type === 'in' ? 'Đã nhận' : 'Đã trả'}</button></div>`;
    }).join('') + duePlans.map(p => `<div class="item">${tile('sv_' + p.kind)}<div class="main"><div class="t">Góp ${SAVE_KINDS[p.kind].toLowerCase()}</div><div class="s">Ngày ${p.day} · ${money(p.amount)}</div></div><button class="btn sm" data-act="applySave" data-id="${p.id}">Đã góp</button></div>`).join('') + '</section>';
  }

  h += flowCard();

  const alerts = S.tx.length ? buildAlerts() : [];
  if (alerts.length) {
    const shown = allAlerts ? alerts : alerts.slice(0, 2);
    h += `<section class="card"><div class="head"><h3>Nhắc nhở</h3><span>${alerts.length}</span></div>${shown.map(a => `<div class="alert ${a.level}"><i></i><div>${a.text}</div></div>`).join('')}
      ${alerts.length > 2 ? `<button class="link" data-act="toggleAlerts">${allAlerts ? 'Thu gọn' : `Xem thêm ${alerts.length - 2} nhắc nhở`}</button>` : ''}</section>`;
  }
  return h;
}

function renderTx() {
  const st = monthStat(curMonth);
  let h = monthNav();
  h += `<section class="card">${kpis(['Thu', money(st.income), '', 'in'], ['Chi', money(st.expense), '', 'out'], ['Còn lại', money(st.closing)])}</section>`;
  if (S.anchor && curMonth <= S.anchor.date.slice(0, 7)) h += `<div class="note info gap">Số dư chốt lúc ${S.anchor.time} ngày ${dmy(S.anchor.date)}. Khoản trước lúc đó chỉ để thống kê.</div>`;
  h += segmented('filter', 'filter', [['all', 'Tất cả'], ['in', 'Tiền vào'], ['out', 'Chi tiêu']], txFilter);
  const moves = txFilter === 'all' ? S.savings.filter(e => e.paid > 0 && e.date.startsWith(curMonth)) : [];
  const list = st.list.filter(t => txFilter === 'all' || t.type === txFilter).concat(moves).sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return h + empty('list', 'Chưa có giao dịch. Bấm nút + để ghi.');
  for (const d of [...new Set(list.map(t => t.date))]) {
    const items = list.filter(t => t.date === d);
    const net = sum(items, t => (t.kind ? (t.dir === 'in' ? -t.paid : t.paid) : signed(t)));
    h += `<div class="dayhdr"><span>${dayLabel(d)}</span><span>${net > 0 ? '+' : ''}${money(net)}</span></div><section class="card list">${items.map(t => (t.kind ? moveItem(t) : txItem(t))).join('')}</section>`;
  }
  return h;
}

function renderSave() {
  const list = upToToday(), total = savingsTotal(list);
  let h = `<section class="balance"><div class="lbl">Tổng tích góp</div><div class="big">${money(total)}</div>
    <div class="sub"><span>Dùng cho mục tiêu <b>${money(goalPool(list))}</b></span></div></section>
    <div class="actions">
      <button class="act main-act" data-act="addSaving" data-v="from"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Thêm tiền tích góp</button>
      ${S.savings.length ? '<button class="act" data-act="addSaving" data-v="out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>Rút ra</button>' : ''}
    </div>`;
  if (!S.savings.length) h += empty('sv_gold', 'Bấm <b>Thêm tiền tích góp</b> để cất từ tiền đang sử dụng, hoặc ghi vàng, tiền bạn đã giữ từ trước.');
  const kinds = Object.keys(SAVE_KINDS).filter(k => S.savings.some(e => e.kind === k));
  if (kinds.length) {
    h += '<section class="card"><div class="head"><h3>Đang có</h3><span>Dùng cho mục tiêu</span></div>' + kinds.map(k => {
      const held = k === 'gold' ? qtyText(sum(Object.keys(GOLD_TYPES), c => goldHeld(c))) + ' · ' : '';
      return `<div class="item">${tile('sv_' + k)}<div class="main"><div class="t">${SAVE_KINDS[k]}</div><div class="s">${held}${money(kindValue(k))}</div></div>
        <input type="checkbox" class="switch" data-goalkind="${k}" aria-label="Dùng ${SAVE_KINDS[k]} cho mục tiêu" ${S.goalKinds[k] ? 'checked' : ''}></div>`;
    }).join('') + '</section>';
  }
  const golds = Object.keys(GOLD_TYPES).filter(c => goldHeld(c) > 0);
  if (golds.length) {
    h += '<section class="card"><div class="head"><h3>Vàng</h3><button class="link" data-act="refreshGold">Cập nhật giá</button></div>' + golds.map(c => {
      const q = goldHeld(c), p = goldPrice(c);
      return `<div class="item"><div class="main"><div class="t">${GOLD_TYPES[c]}</div><div class="s">${qtyText(q)}${p ? ' × ' + short(p) + '/chỉ' : ''}</div></div><div class="amt">${p ? money(q * p) : 'chưa có giá'}</div></div>`;
    }).join('') + `<p class="muted small">${GOLD.date ? `Giá mua vào, nguồn vang.today, cập nhật ${GOLD.time} ngày ${dmy(GOLD.date)}.` : 'Cần có mạng để lấy giá lần đầu.'}</p></section>`;
  }
  h += `<section class="card"><div class="head"><h3>Góp hằng tháng</h3><button class="link" data-act="addPlan">+ Thêm</button></div>` +
    (S.plans.length ? S.plans.map(p => `<div class="item">${tile('sv_' + p.kind)}<div class="main"><div class="t">${SAVE_KINDS[p.kind]}</div><div class="s">Ngày ${p.day} · ${money(p.amount)}</div></div><button class="btn sm" data-act="editPlan" data-id="${p.id}">Sửa</button></div>`).join('')
      : '<p class="muted small">Đặt số tiền góp mỗi tháng, đến tháng app nhắc và bạn bấm một lần để ghi.</p>') + '</section>';
  if (S.savings.length) {
    const hist = [...S.savings].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    h += `<section class="card"><details data-keep="hist"><summary>Lịch sử <span>${hist.length}</span></summary>${hist.slice(0, 50).map(e => {
      const what = e.kind === 'gold' ? qtyText(e.qty) : money(e.amount);
      const how = e.dir === 'out' ? 'Rút ra' : e.paid ? 'Bỏ vào' : 'Có sẵn';
      return `<div class="item tap" data-act="editSaving" data-id="${e.id}">${tile('sv_' + e.kind)}<div class="main"><div class="t">${how} · ${e.kind === 'gold' ? GOLD_TYPES[e.gold] : SAVE_KINDS[e.kind]}</div><div class="s">${dmy(e.date)}${e.note ? ' · ' + esc(e.note) : ''}</div></div><div class="amt ${e.dir === 'in' ? 'in' : ''}">${e.dir === 'in' ? '+' : '−'}${what}</div></div>`;
    }).join('')}</details></section>`;
  }
  return h;
}

function renderGoals() {
  const plan = buildPlan();
  let h = `<div class="head page"><h3>Mục tiêu tiết kiệm</h3><button class="btn sm primary" data-act="addGoal">+ Thêm</button></div>`;
  const done = S.goals.filter(g => g.done);
  if (!plan.goals.length) h += empty('target', 'Đặt mục tiêu mua xe, điện thoại, quỹ dự phòng… Tiền trong Tích góp tự chia cho mục tiêu theo mức ưu tiên.');

  for (const x of plan.goals) {
    const g = x.g, pct = Math.min(100, Math.round(x.saved / g.target * 100));
    const badge = { done: ['good', 'Đã đủ tiền'], good: ['good', 'Đạt được'], warn: ['warn', 'Cần cắt giảm'], bad: ['bad', 'Chưa kịp hạn'] }[x.status];
    h += `<section class="card"><div class="item flat">${goalTile(g.icon)}<div class="main"><div class="t">${esc(g.name)}</div><div class="s">Hạn ${+g.deadline.slice(5)}/${g.deadline.slice(0, 4)} · còn ${x.monthsLeft} tháng</div></div><span class="badge ${badge[0]}">${badge[1]}</span></div>
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="between small"><span><b>${money(x.saved)}</b> / ${money(g.target)}</span><b>${pct}%</b></div>`;
    if (x.remain > 0) {
      h += `<div class="carry"><div><span>Cần góp mỗi tháng</span><b>${money(x.need)}</b></div><div><span>Tháng này đã góp</span><b>${money(x.thisDep)}</b></div></div>`;
      if (x.status === 'bad') {
        h += `<div class="note bad">${x.etaMonths
          ? `Hiện chỉ dành được <b>${money(x.alloc)}/tháng</b>, dự kiến đạt ${monthName(addMonths(thisMonth(), x.etaMonths - 1)).toLowerCase()}.`
          : `Chưa còn tiền dư cho mục tiêu này. Hãy lùi hạn hoặc tăng thu thêm ${money(x.need)}/tháng.`}</div>`;
      }
      const monthly = x.alloc || x.need;
      let acc = x.saved - Math.max(0, x.thisDep), rows = '';
      for (let i = 0; i < 36 && acc < g.target; i++) {
        const put = Math.min(monthly, g.target - acc); acc += put;
        const mk = addMonths(thisMonth(), i);
        rows += `<tr><td>${+mk.slice(5)}/${mk.slice(0, 4)}</td><td>${short(put)}</td><td>${short(acc)}</td><td>${Math.round(acc / g.target * 100)}%</td></tr>`;
      }
      h += `<details data-keep="plan-${g.id}"><summary>Kế hoạch từng tháng</summary><table class="tbl"><tr><th>Tháng</th><th>Góp thêm</th><th>Tích lũy</th><th>Đạt</th></tr>${rows}</table></details>`;
    }
    h += `<div class="row"><button class="btn sm" data-act="editGoal" data-id="${g.id}">Sửa</button>${x.remain === 0 ? `<button class="btn sm" data-act="finishGoal" data-id="${g.id}">Đã mua xong</button>` : ''}</div></section>`;
  }

  if (plan.goals.some(x => x.remain > 0)) {
    const c = plan.cap;
    h += `<section class="card"><div class="head"><h3>Đề xuất chi tiêu</h3></div>`;
    if (!c.income) h += `<p class="muted">Hãy ghi khoản thu hoặc thêm khoản thu cố định để app đề xuất.</p>`;
    else {
      h += kpis(['Thu TB/tháng', money(c.income)], ['Chi TB/tháng', money(c.expense)], ['Đang dư', money(c.free), c.free < 0 ? 'bad' : '']);
      const steps = [];
      steps.push(`Nhận lương, bỏ vào Tích góp trước <b>${money(sum(plan.goals, x => x.alloc))}</b>: ${plan.goals.filter(x => x.alloc > 0).map(x => `${esc(x.g.name)} ${money(x.alloc)}`).join(', ') || 'chưa có khoản dư'}.`);
      if (!plan.gap) steps.push(`Đủ cho tất cả mục tiêu, giữ nguyên cách chi. Còn thừa ${money(plan.spare)}/tháng.`);
      else if (plan.cuts.length) steps.push(`Đang thiếu <b>${money(plan.gap)}/tháng</b>. Đặt trần:<ul>${plan.cuts.map(k => `<li>${k.cat.name}: ${money(k.avg)} → <b>${money(k.limit)}</b></li>`).join('')}</ul>`);
      if (plan.shortfall) steps.push(`Vẫn thiếu <b>${money(plan.shortfall)}/tháng</b>: lùi hạn mục tiêu ưu tiên thấp hoặc tăng thu.`);
      const weekly = Math.max(0, c.expense - plan.totalCut - sum(OUT_CATS.filter(k => k.fixed), k => c.byCat[k.id] || 0)) / 4.3;
      if (weekly > 0) steps.push(`Chi sinh hoạt (ngoài khoản cố định) khoảng <b>${money(weekly)}/tuần</b>.`);
      h += `<ol class="steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol>`;
      if (plan.cuts.length) h += `<button class="btn primary block" data-act="applyPlan">Dùng làm ngân sách tháng</button>`;
      h += `<p class="muted small">${c.months ? `Tính theo trung bình ${c.months} tháng gần nhất.` : 'Chưa đủ 1 tháng trọn vẹn nên đây là ước tính tạm.'}</p>`;
    }
    h += '</section>';
  }
  if (done.length) h += `<section class="card"><div class="head"><h3>Đã hoàn thành</h3></div>${done.map(g => `<div class="item">${goalTile(g.icon)}<div class="main"><div class="t">${esc(g.name)}</div><div class="s">${money(g.target)}</div></div><button class="btn sm" data-act="editGoal" data-id="${g.id}">Sửa</button></div>`).join('')}</section>`;
  return h;
}

function renderSettings() {
  const budgetTotal = sum(Object.values(S.budgets), v => v);
  return `<section class="card"><h3>Giao diện</h3>${segmented('theme', 'theme', [['auto', 'Tự động'], ['light', 'Sáng'], ['dark', 'Tối']], themeChoice())}</section>
  <section class="card"><div class="item flat"><div class="main"><div class="s">Tiền đang sử dụng</div><div class="t">${money(balanceNow())}</div>${S.anchor ? `<div class="s">Chốt ${S.anchor.time} ${dmy(S.anchor.date)}</div>` : ''}</div><button class="btn sm" data-act="setBalance">Điều chỉnh</button></div></section>
  <section class="card"><details data-keep="rec"><summary>Khoản cố định hằng tháng <span>${S.recurring.length}</span></summary><p class="muted small">Lương, tiền nhà, trả góp… Mỗi tháng app nhắc, bạn bấm 1 lần để ghi.</p>
    ${S.recurring.map(r => { const c = catOf(r.type, r.cat); return `<div class="item">${tile(c.id)}<div class="main"><div class="t">${esc(r.note) || c.name}</div><div class="s">Ngày ${r.day} · ${r.type === 'in' ? '+' : '−'}${money(r.amount)}</div></div><button class="btn sm" data-act="editRec" data-id="${r.id}">Sửa</button></div>`; }).join('')}
    <button class="btn block" data-act="addRec">+ Thêm khoản cố định</button></details></section>
  <section class="card"><details data-keep="budget"><summary>Ngân sách mỗi tháng <span>${budgetTotal ? short(budgetTotal) : 'chưa đặt'}</span></summary><p class="muted small">Đặt trần để app cảnh báo. Để trống nếu không giới hạn.</p>
    ${OUT_CATS.map(c => `<div class="item">${tile(c.id)}<label class="main" for="b_${c.id}">${c.name}</label><input class="budget" id="b_${c.id}" data-budget="${c.id}" inputmode="numeric" placeholder="—" value="${S.budgets[c.id] ? NF.format(S.budgets[c.id]) : ''}"></div>`).join('')}</details></section>
  <section class="card"><h3>Dữ liệu</h3><p class="muted small">Dữ liệu chỉ nằm trên thiết bị này. Hãy sao lưu định kỳ. Lần gần nhất: <b>${S.lastBackup ? S.lastBackup.split('-').reverse().join('/') : 'chưa có'}</b></p>
    <div class="row"><button class="btn primary" data-act="export">Sao lưu</button><button class="btn" data-act="import">Khôi phục</button><button class="btn" data-act="csv">Xuất Excel (CSV)</button></div>
    <div class="row">${!S.tx.length ? '<button class="btn" data-act="demo">Nạp dữ liệu mẫu</button>' : ''}<button class="btn danger" data-act="wipe">Xóa toàn bộ</button></div>
    <input type="file" id="importFile" accept=".json,application/json" hidden></section>
  <section class="card"><h3>Cài lên điện thoại</h3><p class="muted small"><b>Android (Chrome):</b> menu ⋮ → “Cài đặt ứng dụng”.<br><b>iPhone (Safari):</b> Chia sẻ → “Thêm vào MH chính”.</p>${installEvt ? '<button class="btn primary" data-act="install">Cài đặt ngay</button>' : ''}</section>
  <section class="card"><div class="between"><h3>Phiên bản</h3><b id="appVersion">${APP_VERSION}</b></div><p class="muted small">Cập nhật ngày ${APP_DATE}. App tự cập nhật khi mở lúc có mạng.</p><p class="small">Dùng không mạng: <b id="offlineState">đang kiểm tra…</b></p><button class="btn" data-act="update">Kiểm tra cập nhật</button></section>`;
}

const TITLES = { home: 'Tổng quan', tx: 'Thu chi', save: 'Tích góp', goals: 'Mục tiêu', settings: 'Cài đặt' };
let shownTab = null, animating = false;
function render() {
  animating = animateNext; animateNext = false;
  // giữ nguyên các mục đang mở khi vẽ lại cùng một màn hình
  const open = shownTab === tab ? [...view.querySelectorAll('details[open][data-keep]')].map(d => d.dataset.keep) : [];
  shownTab = tab;
  $('#pageTitle').textContent = TITLES[tab];
  view.innerHTML = { home: renderHome, tx: renderTx, save: renderSave, goals: renderGoals, settings: renderSettings }[tab]();
  open.forEach(k => { const d = view.querySelector(`details[data-keep="${k}"]`); if (d) d.open = true; });
  if (tab === 'settings') showOfflineState();
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  view.classList.remove('enter');
  if (animating) {
    void view.offsetWidth; // khởi động lại hiệu ứng
    view.classList.add('enter');
    if (tab === 'home') countUp(view.querySelector('#balance'), balanceNow() + savingsTotal());
  } else { cancelAnimationFrame(countFrame); clearTimeout(countTimer); }
}
// Cho chủ app biết máy đã lưu đủ file để mở khi không có mạng hay chưa.
async function showOfflineState() {
  let ready = false;
  try { ready = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller && !!(await caches.match('./app.js')) && !!(await caches.match('./index.html')); } catch (e) { /* không hỗ trợ */ }
  const el = document.querySelector('#offlineState');
  if (el) el.textContent = ready ? 'Sẵn sàng' : 'Chưa sẵn sàng, mở lại khi có mạng';
}
function commit(msg) { save(); render(); if (msg) toast(msg); }

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

// ====================== TỰ TÁCH HÀNG NGHÌN KHI GÕ ======================
function liveGroup(v) {
  // gõ tắt (500k, 1tr5…): bỏ dấu chấm do app tự thêm để không bị hiểu thành số lẻ
  if (/[^\d.,]/.test(v)) return v.replace(/^\d{1,3}(\.\d{3})+(?=[^\d.,])/, m => m.replace(/\./g, ''));
  if (/,\d{0,2}$/.test(v)) return v;              // đang gõ phần lẻ, ví dụ 1,5tr
  const digits = v.replace(/\D/g, '').slice(0, 14);
  return digits ? NF.format(Number(digits)) : '';
}
function onMoneyInput(e) {
  const el = e.target;
  if (e.isComposing || !el.matches || !el.matches('input.amt, input.budget')) return;
  let v = el.value, caret = el.selectionStart ?? v.length;
  // dấu chấm do người dùng tự gõ được coi như dấu phẩy
  if (e.data === '.' && v[caret - 1] === '.') v = v.slice(0, caret - 1) + ',' + v.slice(caret);
  const next = liveGroup(v);
  if (next === el.value) return;
  // giữ con trỏ đứng sau đúng số ký tự (không tính dấu chấm)
  let keep = v.slice(0, caret).replace(/\./g, '').length, pos = 0;
  while (pos < next.length && keep > 0) { if (next[pos] !== '.') keep--; pos++; }
  el.value = next;
  el.setSelectionRange(pos, pos);
}
document.addEventListener('input', onMoneyInput, true); // chạy trước phần hiển thị gợi ý

// ====================== HỘP NHẬP LIỆU ======================
const modalBg = $('#modalBg'), modal = $('#modal');
let closeTimer = 0;
function closeModal() {
  if (modalBg.hidden || modalBg.classList.contains('closing')) return;
  modalBg.classList.add('closing');
  closeTimer = setTimeout(() => { modalBg.hidden = true; modalBg.classList.remove('closing'); modal.innerHTML = ''; }, reduceMotion() ? 0 : 240);
}
function openModal(title, body, onSave, onDelete) {
  modal.innerHTML = `<h2>${title}</h2><form id="mf" novalidate>${body}<div class="row between" style="margin-top:14px">
    ${onDelete ? '<button type="button" class="btn danger" id="mDel">Xóa</button>' : '<span></span>'}
    <div class="row"><button type="button" class="btn" id="mCancel">Hủy</button><button type="submit" class="btn primary">Lưu</button></div></div></form>`;
  clearTimeout(closeTimer); modalBg.classList.remove('closing');
  modalBg.hidden = false;
  const form = $('#mf');
  form.onsubmit = e => { e.preventDefault(); if (modalBg.classList.contains('closing')) return; if (onSave(form) !== false) closeModal(); };
  $('#mCancel').onclick = closeModal;
  if (onDelete) $('#mDel').onclick = () => { if (confirm('Xóa mục này?')) { onDelete(); closeModal(); } };
  bindAmounts(form);
}
function bindAmounts(form) {
  form.querySelectorAll('input.amt').forEach(inp => {
    const box = inp.closest('.field'), hint = box.querySelector('.hint');
    const update = () => { const v = parseMoney(inp.value); hint.textContent = !inp.value ? 'Gõ được: 500k, 15tr, 1tr5, 1.500.000' : Number.isNaN(v) ? 'Số tiền chưa hợp lệ' : '= ' + money(v); };
    inp.addEventListener('input', update);
    inp.addEventListener('blur', () => { const v = parseMoney(inp.value); if (!Number.isNaN(v)) inp.value = (v < 0 ? '-' : '') + NF.format(Math.abs(v)); update(); });
    update();
    const z = box.querySelector('[data-zeros]');
    if (z) z.onclick = () => { const v = parseMoney(inp.value); if (v) { inp.value = NF.format(v * 1000); update(); } };
  });
}
const amountField = (label, value, name = 'amount') => `<div class="field"><label>${label}</label><div class="row" style="flex-wrap:nowrap"><input class="amt" name="${name}" inputmode="numeric" autocomplete="off" value="${value ? NF.format(value) : ''}" placeholder="0"><button type="button" class="btn" data-zeros>000</button></div><div class="hint"></div></div>`;
const field = (label, inner) => `<div class="field"><label>${label}</label>${inner}</div>`;
function readAmount(form, name = 'amount', allowZero = false) {
  const v = parseMoney(form.elements[name].value);
  if (Number.isNaN(v) || v < 0 || (!allowZero && v === 0) || v > 1e13) { toast('Hãy nhập số tiền hợp lệ'); return null; }
  return v;
}
const chips = (type, selected) => (type === 'in' ? IN_CATS : OUT_CATS).map(c =>
  `<button type="button" class="chip ${c.id === selected ? 'on' : ''}" data-cat="${c.id}">${tile(c.id)}${c.name}</button>`).join('');
function typeAndCat(form, type, cat) {
  let curType = type, curCat = cat;
  const box = form.querySelector('.chips');
  const paint = () => {
    box.innerHTML = chips(curType, curCat);
    form.querySelectorAll('[data-type]').forEach(b => b.classList.toggle('on', b.dataset.type === curType));
  };
  form.addEventListener('click', e => {
    const t = e.target.closest('[data-type]'), c = e.target.closest('[data-cat]');
    if (t) { curType = t.dataset.type; curCat = curType === 'in' ? 'salary' : 'food'; paint(); }
    if (c) { curCat = c.dataset.cat; paint(); }
  });
  paint();
  return () => ({ type: curType, cat: curCat });
}
const typeSeg = `<div class="field"><div class="seg"><button type="button" class="out" data-type="out">Chi tiêu</button><button type="button" class="in" data-type="in">Tiền vào</button></div></div>`;

function txModal(t, type = 'out') {
  const isNew = !t;
  const def = curMonth !== thisMonth() && tab === 'tx' ? curMonth + '-01' : today();
  const v = t || { type, cat: type === 'in' ? 'salary' : 'food', date: def, time: timeOf(new Date()), note: '', amount: 0 };
  let get;
  openModal(isNew ? 'Thêm giao dịch' : 'Sửa giao dịch',
    typeSeg + amountField('Số tiền', v.amount) + field('Danh mục', '<div class="chips"></div>') +
    `<div class="when">${field('Ngày', `<input type="date" name="date" value="${v.date}">`)}${field('Giờ', `<input type="time" name="time" value="${v.time || ''}">`)}</div>` + field('Ghi chú', `<input name="note" maxlength="200" value="${esc(v.note)}" placeholder="Không bắt buộc">`),
    f => {
      const amount = readAmount(f); if (amount === null) return false;
      const date = f.elements.date.value;
      if (!isDate(date)) { toast('Hãy chọn ngày'); return false; }
      const data = { ...get(), amount, date, note: f.elements.note.value.trim() };
      data.time = f.elements.time.value;
      // sửa ghi chú, số tiền… mà không đổi ngày giờ thì giữ nguyên trạng thái đã tính
      data.included = !isNew && !!t.included && t.date === date && (t.time || '') === data.time;
      if (isNew) S.tx.push({ id: uid(), recurId: null, ...data }); else Object.assign(t, data);
      curMonth = date.slice(0, 7);
      commit(covered(data) ? 'Đã ghi, số tiền đang có không đổi' : isNew ? (data.type === 'in' ? 'Đã thêm tiền vào' : 'Đã ghi chi tiêu') : 'Đã cập nhật');
    },
    isNew ? null : () => { S.tx = S.tx.filter(x => x.id !== t.id); commit('Đã xóa'); });
  get = typeAndCat($('#mf'), v.type, v.cat);
  if (isNew) $('#mf').elements.amount.focus();
}

function balanceModal() {
  openModal('Số tiền đang có', `<p class="small muted">Tổng tiền mặt + tài khoản ngân hàng + ví điện tử <b>ngay lúc này</b>. App ghi nhớ ngày giờ bạn lưu: khoản phát sinh trước đó chỉ để thống kê, không làm đổi số này.</p>` + amountField('Số tiền', balanceNow() > 0 ? balanceNow() : 0), f => {
    const v = readAmount(f, 'amount', true); if (v === null) return false;
    setAnchor(v);
    commit('Đã cập nhật số dư');
  });
}

function recModal(r) {
  const v = r || { type: 'in', cat: 'salary', amount: 0, day: 5, note: '' };
  let get;
  openModal(r ? 'Sửa khoản cố định' : 'Thêm khoản cố định',
    typeSeg + amountField('Số tiền mỗi tháng', v.amount) + field('Danh mục', '<div class="chips"></div>') +
    field('Ngày trong tháng (1–31)', `<input type="number" name="day" min="1" max="31" value="${v.day}">`) + field('Tên gợi nhớ', `<input name="note" maxlength="100" value="${esc(v.note)}">`),
    f => {
      const amount = readAmount(f); if (amount === null) return false;
      const data = { ...get(), amount, day: Math.min(31, Math.max(1, num(f.elements.day.value) || 1)), note: f.elements.note.value.trim() };
      if (r) Object.assign(r, data); else S.recurring.push({ id: uid(), ...data });
      commit('Đã lưu khoản cố định');
    },
    r ? () => { S.recurring = S.recurring.filter(x => x.id !== r.id); commit('Đã xóa'); } : null);
  get = typeAndCat($('#mf'), v.type, v.cat);
}

function goalModal(g) {
  const v = g || { name: '', icon: '🏍️', target: 0, deadline: addMonths(thisMonth(), 11), priority: 2 };
  let icon = v.icon;
  openModal(g ? 'Sửa mục tiêu' : 'Mục tiêu mới',
    field('Bạn muốn gì?', `<input name="name" maxlength="60" value="${esc(v.name)}" placeholder="VD: Mua xe máy, điện thoại mới">`) +
    field('Biểu tượng', `<div class="chips" style="grid-template-columns:repeat(5,1fr)">${GOAL_ICONS.map(i => `<button type="button" class="chip ${i === icon ? 'on' : ''}" data-icon="${i}" aria-label="${GOAL_GLYPH[i]}">${goalTile(i)}</button>`).join('')}</div>`) +
    amountField('Số tiền dự kiến', v.target, 'target') +
    field('Muốn đạt vào tháng', `<input type="month" name="deadline" value="${v.deadline}" min="${g ? '' : thisMonth()}">`) +
    field('Mức ưu tiên', `<select name="priority">${[[1, 'Cao'], [2, 'Vừa'], [3, 'Thấp']].map(([n, l]) => `<option value="${n}" ${n === v.priority ? 'selected' : ''}>${l}</option>`).join('')}</select>`),
    f => {
      const name = f.elements.name.value.trim();
      if (!name) { toast('Hãy đặt tên mục tiêu'); return false; }
      const target = readAmount(f, 'target'); if (target === null) return false;
      const deadline = f.elements.deadline.value;
      if (!/^\d{4}-\d{2}$/.test(deadline)) { toast('Hãy chọn tháng muốn đạt'); return false; }
      const data = { name, icon, target, deadline, priority: +f.elements.priority.value };
      if (g) Object.assign(g, data, { done: g.done && target <= goalSaved(g) });
      else S.goals.push({ id: uid(), done: false, deposits: [], ...data });
      commit('Đã lưu mục tiêu');
    },
    g ? () => { S.goals = S.goals.filter(x => x.id !== g.id); commit('Đã xóa'); } : null);
  $('#mf').addEventListener('click', e => {
    const b = e.target.closest('[data-icon]'); if (!b) return;
    icon = b.dataset.icon;
    $('#mf').querySelectorAll('[data-icon]').forEach(x => x.classList.toggle('on', x === b));
  });
}

// ====================== GHI NHANH ======================
const DEFAULT_PRESETS = [
  { cat: 'coffee', amount: 25000, note: 'Cà phê' },
  { cat: 'food', amount: 35000, note: 'Ăn sáng' },
  { cat: 'move', amount: 60000, note: 'Đổ xăng' }
];
const RECONCILE_NOTE = 'Đối chiếu số dư';
// Món quen = cùng loại, cùng số tiền, cùng ghi chú đã ghi từ 2 lần trong 60 ngày gần đây.
function presets() {
  const since = dateKey(new Date(Date.now() - 60 * 864e5)), found = new Map();
  for (const t of S.tx) {
    if (t.type !== 'out' || t.recurId || t.date < since || t.note === RECONCILE_NOTE) continue;
    const key = [t.cat, t.amount, t.note].join('|');
    const p = found.get(key) || { cat: t.cat, amount: t.amount, note: t.note, n: 0, last: '' };
    p.n++; if (t.date > p.last) p.last = t.date;
    found.set(key, p);
  }
  // mỗi món (loại + ghi chú) chỉ một nút, lấy số tiền hay dùng nhất
  const mine = [...found.values()].filter(p => p.n >= 2).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last))
    .filter((p, i, all) => all.findIndex(q => q.cat === p.cat && q.note === p.note) === i).slice(0, 5);
  // chưa đủ thói quen thì bù bằng vài món phổ biến
  for (const d of DEFAULT_PRESETS) if (mine.length < 3 && !mine.some(p => p.cat === d.cat)) mine.push(d);
  return mine;
}
const presetChips = () => `<div class="presets">${presets().map(p => `<button type="button" data-act="preset" data-preset="${esc(JSON.stringify([p.cat, p.amount, p.note]))}">${tile(catOf('out', p.cat).id)}<b>${esc(p.note) || catOf('out', p.cat).name}</b><span>${short(p.amount)}</span></button>`).join('')}</div>`;

function addQuick(type, cat, amount, note = '') {
  const t = { id: uid(), type, cat, amount, date: today(), time: timeOf(new Date()), note, recurId: null, included: false };
  S.tx.push(t);
  curMonth = thisMonth();
  commit();
  undoToast(`Đã ghi ${note || catOf(type, cat).name} ${type === 'in' ? '+' : '−'}${money(amount)}`, () => {
    S.tx = S.tx.filter(x => x.id !== t.id); commit('Đã hoàn tác');
  });
}
const addPreset = el => {
  const [cat, amount, note] = JSON.parse(el.dataset.preset);
  closeModal();
  addQuick('out', cat, amount, note);
};
function undoToast(msg, undo) {
  const box = $('#toast');
  box.textContent = msg;
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Hoàn tác';
  b.onclick = () => { box.hidden = true; undo(); };
  box.appendChild(b); box.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { box.hidden = true; }, 6000);
}

// Bàn phím ghi nhanh: gõ theo NGHÌN đồng (35 = 35.000), chạm biểu tượng là lưu.
let quickKeys = null;
function quickSheet() {
  let type = 'out', digits = '', allCats = false;
  clearTimeout(closeTimer); modalBg.classList.remove('closing');
  const catsByUse = () => {
    const list = type === 'in' ? IN_CATS : OUT_CATS, n = {};
    for (const t of S.tx) if (t.type === type && t.note !== RECONCILE_NOTE) n[t.cat] = (n[t.cat] || 0) + 1;
    return [...list].sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0));
  };
  const amount = () => Number(digits || 0) * 1000;
  modal.innerHTML = `<div id="quick">
    <div class="seg"><button type="button" data-q="type" data-v="out">Chi tiêu</button><button type="button" data-q="type" data-v="in">Tiền vào</button></div>
    <div class="q-amount" id="qAmount" aria-live="polite"></div>
    <div id="qPresets">${presetChips()}</div>
    <div class="q-cats" id="qCats"></div>
    <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'].map(k => `<button type="button" data-q="key" data-v="${k}">${k}</button>`).join('')}</div>
    <button type="button" class="link q-full" data-q="full">Chọn ngày, ghi chú</button></div>`;
  modalBg.hidden = false;
  const box = $('#quick');
  const paintAmount = () => {
    const el = $('#qAmount');
    el.textContent = money(amount());
    el.classList.toggle('zero', !digits);
  };
  const paintType = () => {
    box.querySelectorAll('[data-q=type]').forEach(b => b.classList.toggle('on', b.dataset.v === type));
    const list = catsByUse(), shown = allCats || list.length <= 10 ? list : list.slice(0, 9);
    $('#qCats').innerHTML = shown.map(c => `<button type="button" data-q="cat" data-v="${c.id}">${tile(c.id)}<span>${c.name}</span></button>`).join('') +
      (shown.length < list.length ? `<button type="button" data-q="more">${tile('other')}<span>Xem thêm</span></button>` : '');
    $('#qPresets').hidden = type !== 'out';
  };
  const press = k => {
    if (k === '⌫') digits = digits.slice(0, -1);
    else if ((digits + k).length <= 9) digits = (digits + k).replace(/^0+/, '');
    paintAmount();
  };
  quickKeys = press;
  box.onclick = e => {
    const p = e.target.closest('[data-preset]');
    if (p) return addPreset(p);
    const b = e.target.closest('[data-q]');
    if (!b) return;
    const { q, v } = b.dataset;
    if (q === 'type') { type = v; allCats = false; paintType(); }
    else if (q === 'more') { allCats = true; paintType(); }
    else if (q === 'key') press(v);
    else if (q === 'full') {
      txModal(null, type);
      if (amount()) $('#mf').elements.amount.value = NF.format(amount());
    } else if (q === 'cat') {
      if (!amount()) return toast('Hãy gõ số tiền trước');
      closeModal();
      addQuick(type, v, amount());
    }
  };
  paintType(); paintAmount();
}
document.addEventListener('keydown', e => {
  if (!quickKeys || modalBg.hidden || !$('#quick')) return;
  if (/^\d$/.test(e.key)) quickKeys(e.key);
  else if (e.key === 'Backspace') quickKeys('⌫');
});

// Đối chiếu: nhập số tiền thực còn, phần chênh lệch tự ghi thành một khoản.
function reconcileModal() {
  const now = balanceNow();
  openModal('Đối chiếu số dư',
    `<p class="small muted">App đang tính: <b>${money(now)}</b></p>` +
    amountField('Thực tế bạn còn', 0) + '<div class="note info" id="diffNote" hidden></div>',
    f => {
      const v = readAmount(f, 'amount', true); if (v === null) return false;
      const diff = now - v;
      if (!diff) { toast('Số dư đã khớp'); return; }
      if (diff > 0) addQuick('out', 'misc', diff, RECONCILE_NOTE);
      else addQuick('in', 'otherin', -diff, RECONCILE_NOTE);
    });
  const f = $('#mf');
  f.elements.amount.addEventListener('input', () => {
    const v = parseMoney(f.elements.amount.value), box = $('#diffNote');
    box.hidden = Number.isNaN(v) || !f.elements.amount.value;
    if (box.hidden) return;
    const diff = now - v;
    box.textContent = !diff ? 'Khớp, không cần ghi gì.' : diff > 0 ? `Sẽ ghi "Chi lặt vặt" ${money(diff)}.` : `Bạn có nhiều hơn ${money(-diff)}, sẽ ghi thành tiền vào.`;
  });
  f.elements.amount.focus();
}

// ====================== HỘP TÍCH GÓP ======================
const parseQty = s => { const v = String(s || '').trim().replace(',', '.'); return /^\d+(\.\d{1,3})?$/.test(v) ? +v : NaN; };
function savingModal(e, mode = 'from', kind = 'cash') {
  const isNew = !e;
  if (e) { kind = e.kind; mode = e.dir === 'out' ? 'out' : e.paid ? 'from' : 'have'; }
  const v = e || { amount: 0, qty: 0, gold: 'SJL1L10', paid: 0, date: today(), time: timeOf(new Date()), note: '' };
  // số vàng nhập theo cây nếu chẵn từ 1 cây trở lên
  const unit0 = v.qty >= 10 ? 10 : 1;
  const others = () => S.savings.filter(x => x !== e && x.date <= today());
  let paidTouched = !isNew;
  const taking = mode === 'out';
  openModal(!isNew ? 'Sửa khoản tích góp' : taking ? 'Rút tiền tích góp' : 'Thêm tiền tích góp',
    `<div class="field">${taking ? '' : `<label>Tiền này ở đâu ra?</label><div class="seg">${[['from', 'Lấy từ tiền đang dùng'], ['have', 'Đã có sẵn']].map(([m, l]) => `<button type="button" data-mode="${m}">${l}</button>`).join('')}</div>`}<div class="hint" id="modeHint"></div></div>
     <div class="field"><div class="chips">${Object.entries(SAVE_KINDS).map(([k, l]) => `<button type="button" class="chip" data-kind="${k}">${tile('sv_' + k)}${l}</button>`).join('')}</div></div>
     <div id="moneyBox">${amountField('Số tiền', v.amount)}</div>
     <div id="goldBox">` +
    field('Loại vàng', `<select name="gold">${Object.entries(GOLD_TYPES).map(([c, l]) => `<option value="${c}" ${c === v.gold ? 'selected' : ''}>${l}</option>`).join('')}</select>`) +
    `<div class="when">${field('Số lượng', `<input name="qty" inputmode="decimal" autocomplete="off" placeholder="0" value="${v.qty ? String(v.qty / unit0).replace('.', ',') : ''}">`)}${field('Đơn vị', `<select name="unit"><option value="1" ${unit0 === 1 ? 'selected' : ''}>chỉ</option><option value="10" ${unit0 === 10 ? 'selected' : ''}>cây</option></select>`)}</div>
     <div class="hint gold-est" id="goldEst"></div><div id="paidBox">${amountField('Số tiền', v.paid, 'paid')}</div></div>` +
    `<div class="when">${field('Ngày', `<input type="date" name="date" value="${v.date}">`)}${field('Giờ', `<input type="time" name="time" value="${v.time || ''}">`)}</div>` +
    field('Ghi chú', `<input name="note" maxlength="200" value="${esc(v.note)}" placeholder="Không bắt buộc">`),
    f => {
      const date = f.elements.date.value, time = f.elements.time.value;
      if (!isDate(date)) { toast('Hãy chọn ngày'); return false; }
      const data = { kind, dir: mode === 'out' ? 'out' : 'in', amount: 0, qty: 0, gold: '', paid: 0, date, time, note: f.elements.note.value.trim() };
      data.included = !isNew && !!e.included && e.date === date && (e.time || '') === time;
      if (kind === 'gold') {
        const q = parseQty(f.elements.qty.value) * +f.elements.unit.value;
        if (!(q > 0) || q > 1e6) { toast('Hãy nhập số lượng vàng'); return false; }
        data.qty = Math.round(q * 1000) / 1000; data.gold = f.elements.gold.value;
        if (mode === 'out' && data.qty > goldHeld(data.gold, others())) { toast('Không đủ số vàng loại này để rút'); return false; }
        if (mode !== 'have') {
          const paid = f.elements.paid.value ? readAmount(f, 'paid', true) : 0;
          if (paid === null) return false;
          if (mode === 'from' && !paid) { toast('Nhập số tiền bạn đã trả để mua'); return false; }
          data.paid = paid;
        }
      } else {
        const amount = readAmount(f); if (amount === null) return false;
        data.amount = amount; data.paid = mode === 'have' ? 0 : amount;
        if (mode === 'out' && amount > moneyHeld(kind, others())) { toast('Không thể rút nhiều hơn số đang có'); return false; }
      }
      const available = balanceNow() + (e && e.dir === 'in' && !covered(e) ? e.paid : 0);
      if (mode === 'from' && !covered(data) && data.paid > available) { toast('Số này lớn hơn tiền đang sử dụng'); return false; }
      if (isNew) S.savings.push({ id: uid(), planId: null, ...data }); else Object.assign(e, data);
      commit(mode === 'out' ? 'Đã rút ra' : 'Đã ghi vào tích góp');
      if (data.kind === 'gold') refreshGold();
    },
    isNew ? null : () => { S.savings = S.savings.filter(x => x !== e); commit('Đã xóa'); });

  const f = $('#mf');
  const paint = () => {
    f.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    f.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('on', b.dataset.kind === kind));
    $('#modeHint').textContent = { from: 'Lấy từ tiền đang sử dụng, tổng tiền không đổi.', have: 'Đã giữ từ trước hoặc được tặng, không trừ tiền đang sử dụng.', out: kind === 'gold' ? 'Bán vàng: tiền bán được cộng vào tiền đang sử dụng.' : 'Chuyển về tiền đang sử dụng.' }[mode];
    const gold = kind === 'gold';
    $('#moneyBox').hidden = gold; $('#goldBox').hidden = !gold; $('#paidBox').hidden = mode === 'have';
    $('#paidBox label').textContent = mode === 'out' ? 'Số tiền bán được' : 'Số tiền đã trả để mua';
    if (!gold) return;
    const code = f.elements.gold.value, q = parseQty(f.elements.qty.value) * +f.elements.unit.value;
    const price = goldPrice(code), buySide = goldPrice(code, mode === 'from' ? 'sell' : 'buy');
    $('#goldEst').textContent = !price ? 'Chưa có giá vàng (cần mạng). Vẫn lưu được số lượng.' : q > 0 ? `Giá trị hiện tại ≈ ${money(q * price)}` : `Giá hiện tại: ${money(price)}/chỉ`;
    if (!paidTouched && mode !== 'have') f.elements.paid.value = q > 0 && buySide ? NF.format(Math.round(q * buySide)) : '';
  };
  f.addEventListener('click', ev => {
    const m = ev.target.closest('[data-mode]'), k = ev.target.closest('[data-kind]');
    if (m) { mode = m.dataset.mode; paint(); }
    if (k) { kind = k.dataset.kind; if (kind === 'gold') { if (isNew && mode === 'from') mode = 'have'; refreshGold(); } paint(); }
  });
  f.addEventListener('input', ev => { if (ev.target.name === 'paid') paidTouched = true; else paint(); });
  f.addEventListener('change', paint);
  paint();
}

function planModal(p) {
  const v = p || { kind: 'bank', amount: 0, day: 5 };
  openModal(p ? 'Sửa góp hằng tháng' : 'Góp hằng tháng',
    field('Góp vào', `<select name="kind">${MONEY_KINDS.map(k => `<option value="${k}" ${k === v.kind ? 'selected' : ''}>${SAVE_KINDS[k]}</option>`).join('')}</select>`) +
    amountField('Số tiền mỗi tháng', v.amount) + field('Ngày trong tháng (1–31)', `<input type="number" name="day" min="1" max="31" value="${v.day}">`),
    f => {
      const amount = readAmount(f); if (amount === null) return false;
      const data = { kind: f.elements.kind.value, amount, day: Math.min(31, Math.max(1, num(f.elements.day.value) || 1)) };
      if (p) Object.assign(p, data); else S.plans.push({ id: uid(), ...data });
      commit('Đã lưu');
    },
    p ? () => { S.plans = S.plans.filter(x => x !== p); commit('Đã xóa'); } : null);
}

// ====================== GIÁ VÀNG ======================
// Chỉ tải bảng giá công khai về, không gửi số liệu nào của bạn đi. Mất mạng thì dùng giá lần trước.
const GOLD_URL = 'https://www.vang.today/api/prices';
function loadGold() {
  try { const g = JSON.parse(localStorage.getItem('dongtien.gold')); if (g && g.prices) return g; } catch (e) { /* chưa có */ }
  return { at: 0, date: '', time: '', prices: {} };
}
async function refreshGold(force) {
  if (!force && Date.now() - GOLD.at < 30 * 60e3) return true;
  try {
    const j = await (await fetch(GOLD_URL, { cache: 'no-store' })).json();
    const prices = {};
    for (const code in GOLD_TYPES) {
      const p = j.prices && j.prices[code];
      // chặn số vô lý (đổi đơn vị, lỗi nguồn): giá 1 cây phải từ 20 triệu đến 1 tỷ
      const ok = x => Number.isFinite(x) && x > 2e7 && x < 1e9;
      if (p && p.currency === 'VND' && ok(p.buy)) prices[code] = { buy: p.buy, sell: ok(p.sell) ? p.sell : p.buy };
    }
    if (!Object.keys(prices).length) return false;
    GOLD = { at: Date.now(), date: isDate(j.date) ? j.date : today(), time: isTime(j.time) ? j.time : '', prices: { ...GOLD.prices, ...prices } };
    try { localStorage.setItem('dongtien.gold', JSON.stringify(GOLD)); } catch (e) { /* vẫn dùng cho phiên này */ }
    if (modalBg.hidden && !(document.activeElement && document.activeElement.matches('input'))) render();
    else if (!modalBg.hidden) { const sel = $('#mf') && $('#mf').elements.gold; if (sel) sel.dispatchEvent(new Event('change', { bubbles: true })); }
    return true;
  } catch (e) { return false; }
}
const usesGold = () => S.savings.some(e => e.kind === 'gold');

// ====================== SAO LƯU ======================
function download(name, text, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportJson() {
  S.lastBackup = today(); save();
  download(`dong-tien-sao-luu-${today()}.json`, JSON.stringify(S, null, 2), 'application/json');
  render();
}
function exportCsv() {
  const q = v => { let s = String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [['Ngày', 'Loại', 'Danh mục', 'Số tiền', 'Ghi chú'].map(q).join(',')];
  [...S.tx].sort((a, b) => a.date.localeCompare(b.date)).forEach(t => rows.push([q(t.date), q(t.type === 'in' ? 'Thu' : 'Chi'), q(catOf(t.type, t.cat).name), t.amount, q(t.note)].join(',')));
  [...S.savings].sort((a, b) => a.date.localeCompare(b.date)).forEach(e => rows.push([q(e.date), q(e.dir === 'out' ? 'Rút tích góp' : 'Tích góp'), q(e.kind === 'gold' ? `${GOLD_TYPES[e.gold]} (${qtyText(e.qty)})` : SAVE_KINDS[e.kind]), e.kind === 'gold' ? e.paid : e.amount, q(e.note)].join(',')));
  download(`dong-tien-${today()}.csv`, '﻿' + rows.join('\r\n'), 'text/csv;charset=utf-8');
}
function importJson(file) {
  const r = new FileReader();
  r.onload = () => {
    let d;
    try { d = JSON.parse(r.result); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.tx)) return toast('File không đúng định dạng sao lưu');
    if (!confirm(`Thay toàn bộ dữ liệu hiện tại bằng file này (${d.tx.length} giao dịch)?`)) return;
    S = normalize(d); commit('Đã khôi phục dữ liệu');
  };
  r.readAsText(file);
}

// ====================== DỮ LIỆU MẪU ======================
function demoData() {
  const s = blank(); s.demo = true; s.hasOpening = true; s.opening = 12000000;
  const now = thisMonth(), todayN = new Date().getDate();
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const push = (mk, day, type, cat, amount, note = '') => {
    if (mk === now && day > todayN) return;
    s.tx.push({ id: uid(), type, cat, amount: Math.round(amount / 1000) * 1000, date: `${mk}-${pad2(Math.min(day, daysIn(mk)))}`, note, recurId: null });
  };
  for (let i = 4; i >= 0; i--) {
    const mk = addMonths(now, -i), boost = i === 0 ? 1.35 : 1;
    push(mk, 1, 'in', 'salary', 18000000, 'Lương');
    if (i % 2 === 0) push(mk, 15, 'in', 'side', 2500000, 'Làm thêm');
    push(mk, 2, 'out', 'home', 4000000, 'Tiền nhà');
    push(mk, 8, 'out', 'bills', 750000 + rnd() * 200000);
    for (let d = 1; d <= 28; d++) {
      push(mk, d, 'out', 'food', 90000 + rnd() * 90000);
      if (d % 3 === 0) push(mk, d, 'out', 'coffee', (45000 + rnd() * 120000) * boost);
      if (d % 6 === 0) push(mk, d, 'out', 'move', 80000 + rnd() * 50000);
      if (d % 9 === 0) push(mk, d, 'out', 'shop', (300000 + rnd() * 600000) * boost);
      if (d % 13 === 0) push(mk, d, 'out', 'fun', 250000 + rnd() * 400000);
    }
  }
  s.budgets = { food: 4500000, coffee: 1000000, shop: 1500000 };
  s.recurring = [{ id: uid(), type: 'in', cat: 'salary', amount: 18000000, day: 1, note: 'Lương' }, { id: uid(), type: 'out', cat: 'home', amount: 4000000, day: 2, note: 'Tiền nhà' }];
  s.tx.forEach(t => { const r = s.recurring.find(r => r.note === t.note); if (r) t.recurId = r.id; });
  s.goals = [
    { id: uid(), name: 'Điện thoại mới', icon: '📱', target: 20000000, deadline: addMonths(now, 5), priority: 1, done: false, deposits: [] },
    { id: uid(), name: 'Mua xe máy', icon: '🏍️', target: 45000000, deadline: addMonths(now, 11), priority: 2, done: false, deposits: [] }
  ];
  const saveIn = (monthsAgo, kind, amount, linked, extra = {}) => s.savings.push({ id: uid(), kind, dir: 'in', amount, qty: 0, gold: '', paid: linked ? amount : 0, date: addMonths(now, -monthsAgo) + '-01', time: '08:00', included: false, note: '', planId: null, ...extra });
  saveIn(3, 'bank', 10000000, false);
  saveIn(2, 'cash', 3000000, true);
  saveIn(1, 'bank', 4000000, true);
  saveIn(4, 'gold', 0, false, { qty: 2, gold: 'SJ9999' });
  s.plans = [{ id: uid(), kind: 'bank', amount: 2000000, day: 5 }];
  return s;
}

// ====================== SỰ KIỆN ======================
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (tab === 'settings') render(); });

const actions = {
  month: el => { curMonth = addMonths(curMonth, +el.dataset.v); render(); },
  filter: el => { txFilter = el.dataset.v; render(); },
  period: el => { period = el.dataset.v; anchor = today(); picked = null; allCats = false; animateNext = true; render(); },
  theme: el => { setTheme(el.dataset.v); render(); },
  shift: el => { anchor = shiftAnchor(period, anchor, +el.dataset.v); picked = null; animateNext = true; render(); },
  pick: el => { picked = +el.dataset.v; render(); },
  toggleCats: () => { allCats = !allCats; render(); },
  toggleAlerts: () => { allAlerts = !allAlerts; render(); },
  addTx: el => txModal(null, el.dataset.v),
  editTx: el => { const t = S.tx.find(x => x.id === el.dataset.id); if (t) txModal(t); },
  setBalance: balanceModal,
  addRec: () => recModal(null),
  editRec: el => recModal(S.recurring.find(r => r.id === el.dataset.id)),
  applyRec: el => {
    const r = S.recurring.find(x => x.id === el.dataset.id), mk = thisMonth();
    if (!r || !pendingRecurring(mk).includes(r)) return;
    // Bấm "Đã nhận/Đã trả" nghĩa là tiền đã đi, nên không ghi ngày tương lai.
    const day = Math.min(r.day, daysIn(mk), new Date().getDate());
    S.tx.push({ id: uid(), type: r.type, cat: r.cat, amount: r.amount, date: `${mk}-${pad2(day)}`, time: day === new Date().getDate() ? timeOf(new Date()) : '', note: r.note, recurId: r.id });
    commit('Đã ghi nhận');
  },
  addGoal: () => goalModal(null),
  editGoal: el => goalModal(S.goals.find(g => g.id === el.dataset.id)),
  goSave: () => goTab('save'),
  preset: addPreset,
  reconcile: reconcileModal,
  addSaving: el => savingModal(null, el.dataset.v, 'cash'),
  editSaving: el => { const e = S.savings.find(x => x.id === el.dataset.id); if (e) savingModal(e); },
  addPlan: () => planModal(null),
  editPlan: el => planModal(S.plans.find(p => p.id === el.dataset.id)),
  applySave: el => {
    const p = S.plans.find(x => x.id === el.dataset.id), mk = thisMonth();
    if (!p || !pendingPlans(mk).includes(p)) return;
    if (p.amount > balanceNow()) return toast('Số này lớn hơn tiền đang sử dụng');
    S.savings.push({ id: uid(), kind: p.kind, dir: 'in', amount: p.amount, qty: 0, gold: '', paid: p.amount, date: today(), time: timeOf(new Date()), included: false, note: 'Góp hằng tháng', planId: p.id });
    commit('Đã góp');
  },
  refreshGold: async () => { toast('Đang lấy giá vàng…'); const ok = await refreshGold(true); toast(ok ? 'Đã cập nhật giá vàng' : 'Không lấy được giá, dùng giá lần trước'); },
  finishGoal: el => {
    const g = S.goals.find(x => x.id === el.dataset.id);
    const use = [];
    let need = g.target;
    for (const k of ['bank', 'cash', 'other']) {
      const take = S.goalKinds[k] ? Math.min(need, Math.max(0, moneyHeld(k))) : 0;
      if (take > 0) { use.push([k, take]); need -= take; }
    }
    const fromSave = g.target - need;
    if (!confirm(`Đánh dấu "${g.name}" đã mua xong?\nGhi khoản chi ${money(g.target)} hôm nay:\n- Lấy từ Tích góp: ${money(fromSave)}${need ? `\n- Lấy từ tiền đang sử dụng: ${money(need)} (nếu bạn bán vàng để mua, hãy Rút vàng trước)` : ''}`)) return;
    const stamp = { date: today(), time: timeOf(new Date()) };
    for (const [kind, amount] of use) S.savings.push({ id: uid(), kind, dir: 'out', amount, qty: 0, gold: '', paid: amount, included: false, note: 'Mua: ' + g.name, planId: null, ...stamp });
    g.done = true;
    S.tx.push({ id: uid(), type: 'out', cat: 'other', amount: g.target, note: 'Hoàn thành mục tiêu: ' + g.name, recurId: null, ...stamp });
    commit('Chúc mừng bạn');
  },
  applyPlan: () => { buildPlan().cuts.forEach(c => { if (c.limit > 0) S.budgets[c.cat.id] = c.limit; }); commit('Đã đặt ngân sách theo đề xuất'); },
  demo: () => { S = demoData(); tab = 'home'; commit('Đã nạp dữ liệu mẫu'); },
  clearDemo: () => { if (confirm('Xóa dữ liệu mẫu và bắt đầu nhập số thật?')) { S = blank(); commit(); } },
  wipe: () => { if (confirm('Xóa TOÀN BỘ dữ liệu trên thiết bị này? Không thể hoàn tác.')) { S = blank(); commit('Đã xóa'); } },
  export: exportJson,
  csv: exportCsv,
  import: () => $('#importFile').click(),
  update: checkUpdate,
  install: async () => { if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(); } }
};

view.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && actions[el.dataset.act]) actions[el.dataset.act](el); });
view.addEventListener('change', e => {
  const kind = e.target.dataset.goalkind;
  if (kind) { S.goalKinds[kind] = e.target.checked; return commit(e.target.checked ? 'Đã tính cho mục tiêu' : 'Không tính cho mục tiêu'); }
  if (e.target.id === 'importFile' && e.target.files[0]) return importJson(e.target.files[0]);
  const id = e.target.dataset.budget;
  if (!id) return;
  const raw = e.target.value.trim(), v = raw ? parseMoney(raw) : 0;
  if (Number.isNaN(v) || v < 0) return toast('Số tiền chưa hợp lệ');
  if (v) S.budgets[id] = v; else delete S.budgets[id];
  e.target.value = v ? NF.format(v) : '';
  save(); toast('Đã lưu ngân sách');
});
function goTab(name) {
  tab = name; if (tab === 'home') { anchor = today(); picked = null; }
  for (const k in segFrom) delete segFrom[k];
  animateNext = true;
  render(); window.scrollTo(0, 0);
  if (usesGold()) refreshGold();
}
for (const el of [document.querySelector('.tabbar'), document.querySelector('.topbar')]) {
  el.addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) goTab(b.dataset.tab); });
}
$('#fab').addEventListener('click', () => (tab === 'save' ? savingModal(null, 'from') : quickSheet()));
modalBg.addEventListener('click', e => { if (e.target === modalBg) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
// Mở lại app sau nhiều ngày: cập nhật ngày/tháng hiện tại.
document.addEventListener('visibilitychange', () => { if (!document.hidden && modalBg.hidden) { animateNext = true; render(); if (usesGold()) refreshGold(); } });
$('#themeBtn').addEventListener('click', () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); if (tab === 'settings') render(); });
darkQuery.addEventListener('change', applyTheme);
document.addEventListener('touchstart', () => {}, { passive: true }); // để iOS nhận hiệu ứng nhấn
window.addEventListener('storage', e => { if (e.key === KEY) { S = load(); render(); } });

applyTheme();
render();
if (usesGold()) refreshGold();
// ====================== TỰ CẬP NHẬT ======================
// Mỗi lần mở lại app thì hỏi máy chủ; có bản mới (sw.js đổi) thì tự tải lại. Số liệu không bị đụng đến.
let swReg = null;
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller; // lần cài đầu thì không tải lại
  let reloading = false;
  const applyUpdate = () => {
    // đang nhập dở thì đợi xong mới tải lại
    if (!modalBg.hidden || (document.activeElement && document.activeElement.matches('input, select, textarea'))) return setTimeout(applyUpdate, 1000);
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true; applyUpdate();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { swReg = r; r.update().catch(() => {}); }).catch(() => {});
  const check = () => { if (swReg && !document.hidden) swReg.update().catch(() => {}); };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
}
async function checkUpdate() {
  if (!swReg) return toast('Trình duyệt này không tự cập nhật được');
  toast('Đang kiểm tra…');
  try {
    await swReg.update();
    if (!swReg.installing && !swReg.waiting) setTimeout(() => toast('Đang là bản mới nhất'), 600);
    else toast('Có bản mới, đang tải…');
  } catch (e) { toast('Không có mạng, thử lại sau'); }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
