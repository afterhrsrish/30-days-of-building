(() => {
  "use strict";

  const STORAGE_KEY = "splitchai_v1";

  /** @typedef {{ id: string, name: string, upiId: string }} Roommate */
  /** @typedef {{ id: string, title: string, amountPaise: number, paidBy: string, splitBetween: string[], createdAt: number }} Expense */
  /** @typedef {{ fromId: string, toId: string, amountPaise: number }} Settlement */

  /** @type {{ roommates: Roommate[], expenses: Expense[] }} */
  let state = {
    roommates: [],
    expenses: [],
  };

  let resetConfirmTimer = null;
  let toastTimer = null;

  // DOM Elements
  const els = {
    loadSampleBtn: document.getElementById("load-sample-btn"),
    resetAllBtn: document.getElementById("reset-all-btn"),
    resetAllLabel: document.getElementById("reset-all-label"),

    statTotalSpent: document.getElementById("stat-total-spent"),
    statExpenseCount: document.getElementById("stat-expense-count"),
    statTransferCount: document.getElementById("stat-transfer-count"),

    roommateForm: document.getElementById("roommate-form"),
    roommateName: document.getElementById("roommate-name"),
    roommateUpi: document.getElementById("roommate-upi"),
    roommateError: document.getElementById("roommate-error"),
    roommatesCount: document.getElementById("roommates-count"),
    roommatesList: document.getElementById("roommates-list"),
    roommatesEmpty: document.getElementById("roommates-empty"),

    expenseForm: document.getElementById("expense-form"),
    expenseTitle: document.getElementById("expense-title"),
    expenseAmount: document.getElementById("expense-amount"),
    expensePaidBy: document.getElementById("expense-paid-by"),
    splitBetweenList: document.getElementById("split-between-list"),
    splitSelectAll: document.getElementById("split-select-all"),
    splitSelectNone: document.getElementById("split-select-none"),
    expenseError: document.getElementById("expense-error"),
    addExpenseBtn: document.getElementById("add-expense-btn"),

    copyWhatsappBtn: document.getElementById("copy-whatsapp-btn"),
    balancesStrip: document.getElementById("balances-strip"),
    settlementList: document.getElementById("settlement-list"),
    settlementEmpty: document.getElementById("settlement-empty"),

    historyCount: document.getElementById("history-count"),
    expenseList: document.getElementById("expense-list"),
    historyEmpty: document.getElementById("history-empty"),

    toast: document.getElementById("toast"),
  };

  // --- Utilities ---

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function formatINR(paise) {
    const absRupees = Math.abs(paise) / 100;
    const formatted = absRupees.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${paise < 0 ? "-" : ""}₹${formatted}`;
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2400);
  }

  function setError(el, msg) {
    if (!msg) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }

  // --- Persistence ---

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("Could not save to localStorage");
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.roommates) && Array.isArray(parsed.expenses)) {
        state = {
          roommates: parsed.roommates,
          expenses: parsed.expenses,
        };
      }
    } catch {
      // Ignore corrupted localStorage and start fresh
    }
  }

  // --- Settlement Math (Paise-exact) ---

  /**
   * Computes net balance in paise for each roommate.
   * Positive = owed money (creditor); Negative = owes money (debtor).
   * @returns {Map<string, number>}
   */
  function computeNetBalances() {
    const balances = new Map();
    for (const r of state.roommates) {
      balances.set(r.id, 0);
    }

    for (const exp of state.expenses) {
      const validParticipants = exp.splitBetween.filter((id) => balances.has(id));
      if (!balances.has(exp.paidBy) || validParticipants.length === 0) continue;

      balances.set(exp.paidBy, balances.get(exp.paidBy) + exp.amountPaise);

      const n = validParticipants.length;
      const baseShare = Math.floor(exp.amountPaise / n);
      const remainder = exp.amountPaise % n;

      validParticipants.forEach((id, idx) => {
        const share = baseShare + (idx < remainder ? 1 : 0);
        balances.set(id, balances.get(id) - share);
      });
    }

    return balances;
  }

  /**
   * Calculates minimum-transaction settlements using greedy debtor-creditor matching.
   * @param {Map<string, number>} balances
   * @returns {Settlement[]}
   */
  function computeSettlements(balances) {
    const debtors = [];
    const creditors = [];

    for (const [id, bal] of balances.entries()) {
      if (bal < 0) debtors.push({ id, amount: -bal });
      else if (bal > 0) creditors.push({ id, amount: bal });
    }

    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    const settlements = [];
    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
      const d = debtors[i];
      const c = creditors[j];
      const transfer = Math.min(d.amount, c.amount);

      if (transfer > 0) {
        settlements.push({
          fromId: d.id,
          toId: c.id,
          amountPaise: transfer,
        });
      }

      d.amount -= transfer;
      c.amount -= transfer;

      if (d.amount === 0) i++;
      if (c.amount === 0) j++;
    }

    return settlements;
  }

  function buildUpiLink(creditor, amountPaise, note = "SplitChai settlement") {
    const amountStr = (amountPaise / 100).toFixed(2);
    const params = [
      `pa=${encodeURIComponent(creditor.upiId.trim())}`,
      `pn=${encodeURIComponent(creditor.name.trim())}`,
      `am=${encodeURIComponent(amountStr)}`,
      "cu=INR",
      `tn=${encodeURIComponent(note)}`,
    ].join("&");
    return `upi://pay?${params}`;
  }

  // --- Rendering ---

  function getRoommateMap() {
    return new Map(state.roommates.map((r) => [r.id, r]));
  }

  function render() {
    const rMap = getRoommateMap();
    const balances = computeNetBalances();
    const settlements = computeSettlements(balances);
    const totalPaise = state.expenses.reduce((sum, e) => sum + e.amountPaise, 0);

    // Summary Strip
    els.statTotalSpent.textContent = formatINR(totalPaise);
    els.statExpenseCount.textContent = String(state.expenses.length);
    els.statTransferCount.textContent = String(settlements.length);

    renderRoommates(rMap);
    renderExpenseFormOptions();
    renderSettlements(rMap, balances, settlements);
    renderHistory(rMap);
  }

  function renderRoommates() {
    els.roommatesCount.textContent = String(state.roommates.length);
    els.roommatesList.innerHTML = "";
    els.roommatesEmpty.hidden = state.roommates.length > 0;

    for (const r of state.roommates) {
      const li = document.createElement("li");
      li.className = "roommate-item";

      const meta = document.createElement("div");
      meta.className = "roommate-meta";

      const nameSpan = document.createElement("span");
      nameSpan.className = "roommate-name";
      nameSpan.textContent = r.name;

      const upiSpan = document.createElement("span");
      upiSpan.className = r.upiId ? "roommate-upi" : "roommate-upi missing";
      upiSpan.textContent = r.upiId || "No UPI ID";

      meta.append(nameSpan, upiSpan);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-btn";
      delBtn.title = `Remove ${r.name}`;
      delBtn.setAttribute("aria-label", `Remove ${r.name}`);
      delBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" x2="6" y1="6" y2="18" />
          <line x1="6" x2="18" y1="6" y2="18" />
        </svg>
      `;
      delBtn.addEventListener("click", () => handleRemoveRoommate(r.id));

      li.append(meta, delBtn);
      els.roommatesList.appendChild(li);
    }
  }

  function renderExpenseFormOptions() {
    const prevPaidBy = els.expensePaidBy.value;
    els.expensePaidBy.innerHTML = "";
    els.splitBetweenList.innerHTML = "";

    const hasRoommates = state.roommates.length > 0;
    els.addExpenseBtn.disabled = state.roommates.length < 1;
    els.expensePaidBy.disabled = !hasRoommates;

    if (!hasRoommates) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Add a roommate first";
      els.expensePaidBy.appendChild(opt);
      return;
    }

    for (const r of state.roommates) {
      const opt = document.createElement("option");
      opt.value = r.id;
      opt.textContent = r.name;
      els.expensePaidBy.appendChild(opt);

      const label = document.createElement("label");
      label.className = "check-chip";

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.name = "splitBetween";
      cb.value = r.id;
      cb.checked = true;

      const text = document.createElement("span");
      text.textContent = r.name;

      label.append(cb, text);
      els.splitBetweenList.appendChild(label);
    }

    if (state.roommates.some((r) => r.id === prevPaidBy)) {
      els.expensePaidBy.value = prevPaidBy;
    }
  }

  function renderSettlements(rMap, balances, settlements) {
    // Net balances strip
    els.balancesStrip.innerHTML = "";
    if (state.roommates.length > 0 && state.expenses.length > 0) {
      els.balancesStrip.hidden = false;
      for (const r of state.roommates) {
        const bal = balances.get(r.id) || 0;
        const pill = document.createElement("div");
        pill.className = "balance-pill";

        const nameEl = document.createElement("span");
        nameEl.className = "b-name";
        nameEl.textContent = r.name;

        const valEl = document.createElement("span");
        valEl.className = `b-val mono ${bal > 0 ? "pos" : bal < 0 ? "neg" : "zero"}`;
        valEl.textContent = `${bal > 0 ? "+" : ""}${formatINR(bal)}`;

        pill.append(nameEl, valEl);
        els.balancesStrip.appendChild(pill);
      }
    } else {
      els.balancesStrip.hidden = true;
    }

    // Settlement rows
    els.settlementList.innerHTML = "";
    els.settlementEmpty.hidden = settlements.length > 0;
    els.copyWhatsappBtn.disabled = state.expenses.length === 0;

    if (settlements.length === 0 && state.expenses.length > 0) {
      els.settlementEmpty.textContent = "Everyone is settled up.";
    } else if (settlements.length === 0) {
      els.settlementEmpty.textContent =
        "No pending settlements. Add roommates and expenses to calculate minimum transfers.";
    }

    for (const s of settlements) {
      const from = rMap.get(s.fromId);
      const to = rMap.get(s.toId);
      if (!from || !to) continue;

      const li = document.createElement("li");
      li.className = "settlement-item";

      // Top row: From -> To | Amount
      const top = document.createElement("div");
      top.className = "settlement-top";

      const flow = document.createElement("div");
      flow.className = "settlement-flow";

      const fromEl = document.createElement("span");
      fromEl.textContent = from.name;

      const arrowEl = document.createElement("span");
      arrowEl.className = "settlement-arrow";
      arrowEl.setAttribute("aria-hidden", "true");
      arrowEl.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="5" x2="19" y1="12" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      `;

      const toEl = document.createElement("span");
      toEl.textContent = to.name;

      flow.append(fromEl, arrowEl, toEl);

      const amtEl = document.createElement("span");
      amtEl.className = "settlement-amount mono";
      amtEl.textContent = formatINR(s.amountPaise);

      top.append(flow, amtEl);

      // Bottom row: UPI info & action buttons
      const actions = document.createElement("div");
      actions.className = "settlement-actions";

      const hint = document.createElement("span");
      hint.className = "upi-hint";
      hint.textContent = to.upiId ? `UPI: ${to.upiId}` : `${to.name} has no UPI ID`;

      const btns = document.createElement("div");
      btns.className = "settlement-btns";

      const hasUpi = Boolean(to.upiId && to.upiId.trim());
      const upiUrl = hasUpi ? buildUpiLink(to, s.amountPaise) : "#";

      const payLink = document.createElement("a");
      payLink.className = "btn btn-primary btn-sm";
      payLink.href = upiUrl;
      if (!hasUpi) {
        payLink.setAttribute("aria-disabled", "true");
        payLink.tabIndex = -1;
      }
      payLink.innerHTML = `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" x2="21" y1="14" y2="3" />
        </svg>
        <span>Pay via UPI</span>
      `;

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary btn-sm";
      copyBtn.disabled = !hasUpi;
      copyBtn.innerHTML = `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
        <span>Copy Link</span>
      `;
      copyBtn.addEventListener("click", async () => {
        if (!hasUpi) return;
        await copyToClipboard(upiUrl);
        showToast(`Copied UPI link for ${to.name}`);
      });

      btns.append(payLink, copyBtn);
      actions.append(hint, btns);
      li.append(top, actions);
      els.settlementList.appendChild(li);
    }
  }

  function renderHistory(rMap) {
    els.historyCount.textContent = String(state.expenses.length);
    els.expenseList.innerHTML = "";
    els.historyEmpty.hidden = state.expenses.length > 0;

    // Show newest first
    const ordered = [...state.expenses].reverse();
    for (const exp of ordered) {
      const payer = rMap.get(exp.paidBy);
      const payerName = payer ? payer.name : "Unknown";
      const splitNames = exp.splitBetween
        .map((id) => rMap.get(id)?.name)
        .filter(Boolean);

      const li = document.createElement("li");
      li.className = "expense-item";

      const main = document.createElement("div");
      main.className = "expense-main";

      const title = document.createElement("span");
      title.className = "expense-title";
      title.textContent = exp.title;

      const sub = document.createElement("span");
      sub.className = "expense-sub";
      const splitSummary =
        splitNames.length === state.roommates.length && state.roommates.length > 1
          ? `all (${splitNames.length})`
          : splitNames.join(", ");
      sub.textContent = `Paid by ${payerName} · Split: ${splitSummary}`;

      main.append(title, sub);

      const right = document.createElement("div");
      right.className = "expense-right";

      const amt = document.createElement("span");
      amt.className = "expense-amount mono";
      amt.textContent = formatINR(exp.amountPaise);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-btn";
      delBtn.title = `Delete ${exp.title}`;
      delBtn.setAttribute("aria-label", `Delete ${exp.title}`);
      delBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </svg>
      `;
      delBtn.addEventListener("click", () => handleDeleteExpense(exp.id));

      right.append(amt, delBtn);
      li.append(main, right);
      els.expenseList.appendChild(li);
    }
  }

  // --- Handlers ---

  function handleAddRoommate(e) {
    e.preventDefault();
    setError(els.roommateError, "");

    const name = els.roommateName.value.trim();
    const upiId = els.roommateUpi.value.trim();

    if (!name) {
      setError(els.roommateError, "Enter a roommate name.");
      els.roommateName.focus();
      return;
    }

    const duplicate = state.roommates.some(
      (r) => r.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      setError(els.roommateError, `"${name}" is already in the roommate list.`);
      els.roommateName.focus();
      return;
    }

    if (upiId && !/^[\w.\-_]+@[\w.\-]+$/.test(upiId)) {
      setError(els.roommateError, "UPI ID should look like name@bank.");
      els.roommateUpi.focus();
      return;
    }

    state.roommates.push({ id: uid("rm"), name, upiId });
    saveState();
    render();

    els.roommateName.value = "";
    els.roommateUpi.value = "";
    els.roommateName.focus();
    showToast(`Added ${name}`);
  }

  function handleRemoveRoommate(roommateId) {
    const roommate = state.roommates.find((r) => r.id === roommateId);
    if (!roommate) return;

    const inExpenses = state.expenses.some(
      (exp) => exp.paidBy === roommateId || exp.splitBetween.includes(roommateId)
    );

    if (inExpenses) {
      setError(
        els.roommateError,
        `Cannot remove ${roommate.name} while they appear in expense history.`
      );
      return;
    }

    setError(els.roommateError, "");
    state.roommates = state.roommates.filter((r) => r.id !== roommateId);
    saveState();
    render();
    showToast(`Removed ${roommate.name}`);
  }

  function handleAddExpense(e) {
    e.preventDefault();
    setError(els.expenseError, "");

    if (state.roommates.length === 0) {
      setError(els.expenseError, "Add roommates before adding an expense.");
      return;
    }

    const title = els.expenseTitle.value.trim();
    const rawAmount = parseFloat(els.expenseAmount.value);
    const paidBy = els.expensePaidBy.value;
    const splitBetween = Array.from(
      els.splitBetweenList.querySelectorAll('input[name="splitBetween"]:checked')
    ).map((cb) => cb.value);

    if (!title) {
      setError(els.expenseError, "Enter an expense title.");
      els.expenseTitle.focus();
      return;
    }

    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      setError(els.expenseError, "Enter a valid amount greater than ₹0.");
      els.expenseAmount.focus();
      return;
    }

    const amountPaise = Math.round(rawAmount * 100);
    if (amountPaise <= 0) {
      setError(els.expenseError, "Amount must be at least ₹0.01.");
      return;
    }

    if (!paidBy) {
      setError(els.expenseError, "Select who paid.");
      return;
    }

    if (splitBetween.length === 0) {
      setError(els.expenseError, "Select at least one roommate to split between.");
      return;
    }

    state.expenses.push({
      id: uid("exp"),
      title,
      amountPaise,
      paidBy,
      splitBetween,
      createdAt: Date.now(),
    });

    saveState();
    render();

    els.expenseTitle.value = "";
    els.expenseAmount.value = "";
    els.expenseTitle.focus();
    showToast(`Added "${title}"`);
  }

  function handleDeleteExpense(expenseId) {
    const exp = state.expenses.find((e) => e.id === expenseId);
    state.expenses = state.expenses.filter((e) => e.id !== expenseId);
    setError(els.roommateError, "");
    saveState();
    render();
    if (exp) showToast(`Deleted "${exp.title}"`);
  }

  async function handleCopyWhatsappSummary() {
    if (state.expenses.length === 0) return;

    const rMap = getRoommateMap();
    const balances = computeNetBalances();
    const settlements = computeSettlements(balances);
    const totalPaise = state.expenses.reduce((sum, e) => sum + e.amountPaise, 0);

    const lines = [
      "*SplitChai — Hostel Settlement*",
      `Total Spend: ${formatINR(totalPaise)} (${state.expenses.length} ${
        state.expenses.length === 1 ? "expense" : "expenses"
      })`,
      "",
    ];

    if (settlements.length === 0) {
      lines.push("All settled up! Zero pending transfers.");
    } else {
      lines.push("*Pending Transfers:*");
      for (const s of settlements) {
        const from = rMap.get(s.fromId);
        const to = rMap.get(s.toId);
        if (!from || !to) continue;
        const upiNote = to.upiId ? ` (UPI: ${to.upiId})` : "";
        lines.push(`- ${from.name} -> ${to.name}: ${formatINR(s.amountPaise)}${upiNote}`);
      }
    }

    await copyToClipboard(lines.join("\n"));
    showToast("Copied WhatsApp summary");
  }

  function handleLoadSampleData() {
    const rm1 = { id: "rm_aarav", name: "Aarav", upiId: "aarav.sharma@okaxis" };
    const rm2 = { id: "rm_rohan", name: "Rohan", upiId: "rohan.verma@oksbi" };
    const rm3 = { id: "rm_kabir", name: "Kabir", upiId: "kabir.mehta@ybl" };
    const rm4 = { id: "rm_priya", name: "Priya", upiId: "" };

    const allIds = [rm1.id, rm2.id, rm3.id, rm4.id];
    const now = Date.now();

    state = {
      roommates: [rm1, rm2, rm3, rm4],
      expenses: [
        {
          id: "exp_1",
          title: "Chai & Samosa (Tapri)",
          amountPaise: 18000,
          paidBy: rm1.id,
          splitBetween: allIds,
          createdAt: now - 3600 * 1000 * 18,
        },
        {
          id: "exp_2",
          title: "Late Night Maggi & Eggs",
          amountPaise: 32000,
          paidBy: rm2.id,
          splitBetween: [rm1.id, rm2.id, rm3.id],
          createdAt: now - 3600 * 1000 * 10,
        },
        {
          id: "exp_3",
          title: "Domino's Medium Pizza",
          amountPaise: 64900,
          paidBy: rm3.id,
          splitBetween: allIds,
          createdAt: now - 3600 * 1000 * 4,
        },
        {
          id: "exp_4",
          title: "Detergent & Room Supplies",
          amountPaise: 26000,
          paidBy: rm1.id,
          splitBetween: [rm1.id, rm4.id],
          createdAt: now - 3600 * 1000 * 1,
        },
      ],
    };

    setError(els.roommateError, "");
    setError(els.expenseError, "");
    saveState();
    render();
    showToast("Loaded sample hostel splits");
  }

  function handleResetAll() {
    const isConfirming = els.resetAllBtn.dataset.confirm === "true";
    if (!isConfirming) {
      els.resetAllBtn.dataset.confirm = "true";
      els.resetAllLabel.textContent = "Confirm Reset?";
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = setTimeout(() => {
        els.resetAllBtn.dataset.confirm = "false";
        els.resetAllLabel.textContent = "Reset All";
      }, 3000);
      return;
    }

    clearTimeout(resetConfirmTimer);
    els.resetAllBtn.dataset.confirm = "false";
    els.resetAllLabel.textContent = "Reset All";

    state = { roommates: [], expenses: [] };
    localStorage.removeItem(STORAGE_KEY);
    setError(els.roommateError, "");
    setError(els.expenseError, "");
    render();
    showToast("All data cleared");
  }

  // --- Event Binding ---

  function init() {
    loadState();
    render();

    els.roommateForm.addEventListener("submit", handleAddRoommate);
    els.expenseForm.addEventListener("submit", handleAddExpense);
    els.loadSampleBtn.addEventListener("click", handleLoadSampleData);
    els.resetAllBtn.addEventListener("click", handleResetAll);
    els.copyWhatsappBtn.addEventListener("click", handleCopyWhatsappSummary);

    els.splitSelectAll.addEventListener("click", () => {
      els.splitBetweenList
        .querySelectorAll('input[name="splitBetween"]')
        .forEach((cb) => {
          cb.checked = true;
        });
    });

    els.splitSelectNone.addEventListener("click", () => {
      els.splitBetweenList
        .querySelectorAll('input[name="splitBetween"]')
        .forEach((cb) => {
          cb.checked = false;
        });
    });
  }

  init();
})();
