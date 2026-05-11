const columns = ["日期", "噗幣", "類型", "備註", "餘額"];

const sourceInput = document.querySelector("#sourceInput");
const resultWrap = document.querySelector("#resultWrap");
const rowCount = document.querySelector("#rowCount");
const statusMessage = document.querySelector("#statusMessage");
const statsScope = document.querySelector("#statsScope");
const monthIncome = document.querySelector("#monthIncome");
const monthExpense = document.querySelector("#monthExpense");
const yearIncome = document.querySelector("#yearIncome");
const yearExpense = document.querySelector("#yearExpense");
const downloadBtn = document.querySelector("#downloadBtn");
const clearBtn = document.querySelector("#clearBtn");

let parsedRows = [];

function parsePassbookText(text) {
  const rows = [];
  let ignoredCount = 0;
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");

  lines.forEach((line) => {
    if (!line.trim()) return;

    const cells = line.split("\t");
    while (cells.length && cells[cells.length - 1].trim() === "") {
      cells.pop();
    }

    if (!isValidPassbookRow(cells)) {
      ignoredCount += 1;
      return;
    }

    rows.push({
      "日期": cells[0].trim(),
      "噗幣": cells[1].trim(),
      "類型": cells[2].trim(),
      "備註": cells[3].trim(),
      "餘額": cells[4].trim()
    });
  });

  return { rows, ignoredCount };
}

function isValidPassbookRow(cells) {
  if (cells.length !== 5) return false;

  const [date, amount, type, , balance] = cells.map((cell) => cell.trim());
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const amountPattern = /^[+-]?\d+$/;

  return datePattern.test(date)
    && amountPattern.test(amount)
    && type.length > 0
    && amountPattern.test(balance);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseAmount(value) {
  const normalized = String(value).trim().replace(/,/g, "");
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : 0;
}

function getCurrentPeriods() {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = `${year}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return { year, month };
}

function calculateStats(rows) {
  const periods = getCurrentPeriods();
  const stats = {
    monthIncome: 0,
    monthExpense: 0,
    yearIncome: 0,
    yearExpense: 0
  };

  rows.forEach((row) => {
    const date = row["日期"];
    const amount = parseAmount(row["噗幣"]);

    if (!date || amount === 0) return;

    const isIncome = amount > 0;
    const absoluteAmount = Math.abs(amount);
    const inCurrentMonth = date.startsWith(periods.month);
    const inCurrentYear = date.startsWith(periods.year);

    if (inCurrentMonth) {
      if (isIncome) {
        stats.monthIncome += absoluteAmount;
      } else {
        stats.monthExpense += absoluteAmount;
      }
    }

    if (inCurrentYear) {
      if (isIncome) {
        stats.yearIncome += absoluteAmount;
      } else {
        stats.yearExpense += absoluteAmount;
      }
    }
  });

  return { stats, periods };
}

function formatAmount(value) {
  return new Intl.NumberFormat("zh-Hant").format(value);
}

function renderStats(rows) {
  const { stats, periods } = calculateStats(rows);

  monthIncome.textContent = formatAmount(stats.monthIncome);
  monthExpense.textContent = formatAmount(stats.monthExpense);
  yearIncome.textContent = formatAmount(stats.yearIncome);
  yearExpense.textContent = formatAmount(stats.yearExpense);
  statsScope.textContent = rows.length ? `${periods.month} / ${periods.year}` : "尚未解析";
}

function renderTable(rows) {
  if (!rows.length) {
    resultWrap.innerHTML = '<div class="empty">貼上資料後會自動顯示表格。</div>';
    return;
  }

  const header = columns.map((column) => `<th scope="col">${column}</th>`).join("");
  const body = rows.map((row) => {
    return `<tr>${columns.map((column) => {
      const className = column === "噗幣" || column === "餘額" ? ' class="numeric"' : "";
      return `<td${className}>${escapeHtml(row[column])}</td>`;
    }).join("")}</tr>`;
  }).join("");

  resultWrap.innerHTML = `<table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`;
}

function toCsv(rows) {
  const csvRows = [columns, ...rows.map((row) => columns.map((column) => row[column]))];
  return csvRows.map((row) => row.map((value) => {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
}

function updateResult() {
  const { rows, ignoredCount } = parsePassbookText(sourceInput.value);
  parsedRows = rows;
  renderStats(rows);
  renderTable(rows);

  rowCount.textContent = rows.length ? `${rows.length} 筆資料` : "尚未解析";
  downloadBtn.disabled = rows.length === 0;

  if (rows.length) {
    statusMessage.textContent = ignoredCount
      ? `已整理完成，可以輸出 CSV。已忽略 ${ignoredCount} 列格式不符的資料。`
      : "已整理完成，可以輸出 CSV。";
    statusMessage.classList.remove("error");
  } else {
    statusMessage.textContent = ignoredCount
      ? `沒有可整理的資料。已忽略 ${ignoredCount} 列格式不符的資料。`
      : "CSV 會以 UTF-8 編碼輸出。";
    statusMessage.classList.remove("error");
  }
}

function downloadCsv() {
  if (!parsedRows.length) return;

  const csv = "\ufeff" + toCsv(parsedRows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const today = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = `plurk-passbook-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

sourceInput.addEventListener("input", updateResult);
downloadBtn.addEventListener("click", downloadCsv);
clearBtn.addEventListener("click", () => {
  sourceInput.value = "";
  updateResult();
  sourceInput.focus();
});

updateResult();
