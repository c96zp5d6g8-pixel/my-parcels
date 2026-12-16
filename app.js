
const $ = id => document.getElementById(id);

const parcelList = $("parcelList");
const searchInput = $("search");
const showFormButton = $("showFormButton");
const scanButton = $("scanButton");

let parcels = JSON.parse(localStorage.getItem("parcels")) || [];

function norm(code) {
    return String(code).toUpperCase().replace(/\s+/g, "");
}

function today(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}

function formatDate(date) {
    return date ? date.split("-").reverse().join(".") : "Дата не указана";
}

function saveParcels() {
    const old = localStorage.getItem("parcels");

    if (old !== null) {
        localStorage.setItem("parcels_backup", old);
    }

    localStorage.setItem("parcels", JSON.stringify(parcels));
    localStorage.setItem("parcels_modified", new Date().toISOString());

    updateBackupNotice();
}

function element(tag, styles = {}, text = "") {
    const el = document.createElement(tag);
    Object.assign(el.style, styles);
    el.textContent = text;
    return el;
}

function button(text, color = "#2563eb") {
    const el = element("button", {
        background: color,
        color: "white",
        border: "none",
        borderRadius: "10px",
        padding: "12px",
        fontSize: "14px",
        cursor: "pointer",
        margin: "0",
        boxSizing: "border-box"
    }, text);

    el.type = "button";
    return el;
}

function styleInput(el) {
    Object.assign(el.style, {
        display: "block",
        width: "100%",
        padding: "12px",
        margin: "8px 0 12px",
        border: "1px solid #cbd5e1",
        borderRadius: "10px",
        fontSize: "16px",
        boxSizing: "border-box",
        background: "white",
        color: "#172554"
    });
}

function modal(html) {
    const overlay = document.createElement("div");

    overlay.className = "modal-overlay";

    overlay.innerHTML = `
        <div class="modal" style="max-height:85vh;overflow-y:auto;">
            ${html}
        </div>
    `;

    document.body.appendChild(overlay);

    overlay.onclick = e => {
        if (e.target === overlay) overlay.remove();
    };

    return overlay;
}

// ДОБАВЛЕНИЕ ТОВАРА

function addParcel(scanned = "") {
    const m = modal(`
        <div class="modal-step"></div>
        <h2 class="modal-title"></h2>
        <input class="modal-input" type="text">
        <p class="modal-error"></p>
        <div class="modal-buttons">
            <button class="modal-cancel">Отмена</button>
            <button class="modal-next">Далее</button>
        </div>
    `);

    const input = m.querySelector("input");
    const error = m.querySelector(".modal-error");
    const next = m.querySelector(".modal-next");

    const titles = [
        "Введите код товара",
        "Что это за товар?",
        "Кому принадлежит товар?"
    ];

    const hints = [
        "Введите номер посылки",
        "Например, Детская одежда",
        "Например, Иванов Иван"
    ];

    const answers = [];
    let step = 0;

    function show() {
        m.querySelector(".modal-step").textContent =
            `ШАГ ${step + 1} ИЗ 3`;

        m.querySelector(".modal-title").textContent = titles[step];

        input.placeholder = hints[step];
        input.value = step === 0 ? scanned : "";
        error.textContent = "";

        next.textContent = step === 2 ? "Сохранить товар" : "Далее";

        input.focus();
    }

    function proceed() {
        const value = input.value.trim();

        if (!value) {
            error.textContent = "Пожалуйста, заполни поле";
            return;
        }

        if (step === 0 && parcels.some(p =>
            norm(p.barcode) === norm(value)
        )) {
            error.textContent = "Такой код уже есть в списке!";
            return;
        }

        answers.push(step === 0 ? norm(value) : value);

        if (step < 2) {
            step++;
            show();
        } else {
            parcels.push({
                barcode: answers[0],
                product: answers[1],
                owner: answers[2],
                date: today()
            });

            saveParcels();
            renderParcels();
            m.remove();
        }
    }

    next.onclick = proceed;

    input.onkeydown = e => {
        if (e.key === "Enter") proceed();
    };

    m.querySelector(".modal-cancel").onclick = () => m.remove();

    show();
}

showFormButton.onclick = () => addParcel();

// РЕДАКТИРОВАНИЕ

function editParcel(parcel) {
    const m = modal(`
        <h2 class="modal-title">✏️ Редактирование товара</h2>

        <label>Код товара</label>
        <input id="editBarcode">

        <label>Название товара</label>
        <input id="editProduct">

        <label>Владелец</label>
        <input id="editOwner">

        <label>Дата добавления</label>
        <input id="editDate" type="date">

        <p class="modal-error"></p>

        <div class="modal-buttons">
            <button class="modal-cancel">Отмена</button>
            <button class="modal-next">Сохранить</button>
        </div>
    `);

    const code = m.querySelector("#editBarcode");
    const product = m.querySelector("#editProduct");
    const owner = m.querySelector("#editOwner");
    const date = m.querySelector("#editDate");

    code.value = parcel.barcode;
    product.value = parcel.product;
    owner.value = parcel.owner;
    date.value = parcel.date || "";

    [code, product, owner, date].forEach(styleInput);

    m.querySelector(".modal-next").onclick = () => {
        const barcode = norm(code.value.trim());

        if (!barcode || !product.value.trim() || !owner.value.trim()) {
            m.querySelector(".modal-error").textContent =
                "Заполните все основные поля";
            return;
        }

        if (parcels.some(p =>
            p !== parcel && norm(p.barcode) === barcode
        )) {
            m.querySelector(".modal-error").textContent =
                "Такой код уже существует!";
            return;
        }

        parcel.barcode = barcode;
        parcel.product = product.value.trim();
        parcel.owner = owner.value.trim();
        parcel.date = date.value;

        saveParcels();
        renderParcels();
        m.remove();
    };

    m.querySelector(".modal-cancel").onclick = () => m.remove();
}

// ФИЛЬТРЫ

const periodOptions = `
    <option value="all">Все даты</option>
    <option value="today">За сегодня</option>
    <option value="yesterday">За вчера</option>
    <option value="week">Последние 7 дней</option>
    <option value="month">Текущий месяц</option>
    <option value="lastmonth">Прошлый месяц</option>
    <option value="custom">Выбрать даты</option>
    <option value="unknown">Без даты</option>
`;

function filterPeriod(period, startDate, endDate) {
    const now = new Date();

    let start;
    let end = today();

    if (period === "all") return parcels;

    if (period === "unknown") {
        return parcels.filter(p => !p.date);
    }

    if (period === "today") start = end;

    if (period === "yesterday") {
        const d = new Date(now);
        d.setDate(d.getDate() - 1);
        start = today(d);
        end = start;
    }

    if (period === "week") {
        const d = new Date(now);
        d.setDate(d.getDate() - 6);
        start = today(d);
    }

    if (period === "month") {
        start = today(new Date(now.getFullYear(), now.getMonth(), 1));
    }

    if (period === "lastmonth") {
        start = today(new Date(now.getFullYear(), now.getMonth()-1, 1));
        end = today(new Date(now.getFullYear(), now.getMonth(), 0));
    }

    if (period === "custom") {
        start = startDate;
        end = endDate;
    }

    if (!start || !end || start > end) return [];

    return parcels.filter(p =>
        p.date && p.date >= start && p.date <= end
    );
}

// СТРОКА ПОИСКА

const searchRow = element("div", {
    display: "flex",
    gap: "8px",
    alignItems: "center",
    width: "100%",
    marginBottom: "10px"
});

searchInput.parentNode.insertBefore(searchRow, searchInput);
searchRow.appendChild(searchInput);

Object.assign(searchInput.style, {
    flex: "1",
    minWidth: "0",
    width: "100%",
    margin: "0",
    boxSizing: "border-box"
});

const downloadButton = button("");

downloadButton.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24"
         fill="none" stroke="currentColor"
         stroke-width="2" stroke-linecap="round"
         stroke-linejoin="round">
        <path d="M12 3v12"></path>
        <path d="m7 10 5 5 5-5"></path>
        <path d="M4 16v4h16v-4"></path>
    </svg>
`;

downloadButton.title = "Скачать для карго";
downloadButton.setAttribute("aria-label", "Скачать для карго");

const settingsButton = button("⚙️", "#475569");

settingsButton.title = "Управление базой";
settingsButton.setAttribute("aria-label", "Управление базой");

[downloadButton, settingsButton].forEach(b => {
    Object.assign(b.style, {
        width: "48px",
        height: "48px",
        flex: "0 0 48px",
        padding: "0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "22px"
    });
});

searchRow.append(downloadButton, settingsButton);

const filterPanel = element("div");

filterPanel.innerHTML = `
    <div style="display:flex;gap:8px;">
        <select id="dateFilter" style="flex:1;min-width:0;">
            ${periodOptions}
        </select>

        <select id="ownerFilter" style="flex:1;min-width:0;"></select>
    </div>

    <div id="customDates" style="display:none;">
        <label>С какой даты</label>
        <input id="filterStart" type="date">

        <label>По какую дату</label>
        <input id="filterEnd" type="date">
    </div>

    <div style="display:flex;justify-content:space-between;
                align-items:center;margin:8px 0 15px;">

        <strong id="parcelCount" style="font-size:13px;"></strong>

        <button id="resetFilters" type="button" style="
            width:auto;margin:0;padding:8px;
            font-size:12px;background:#e2e8f0;color:#172554;">
            Сбросить
        </button>
    </div>
`;

searchRow.insertAdjacentElement("afterend", filterPanel);

const dateFilter = $("dateFilter");
const ownerFilter = $("ownerFilter");
const filterStart = $("filterStart");
const filterEnd = $("filterEnd");

[dateFilter, ownerFilter, filterStart, filterEnd].forEach(styleInput);

filterStart.value = today();
filterEnd.value = today();

function fillOwners(select, current = "") {
    const owners = [...new Set(parcels.map(p => p.owner))]
        .sort((a,b) => a.localeCompare(b,"ru"));

    select.innerHTML = '<option value="">Все владельцы</option>';

    owners.forEach(name => {
        const option = document.createElement("option");

        option.value = name;
        option.textContent = name;

        select.appendChild(option);
    });

    select.value = owners.includes(current) ? current : "";
}

dateFilter.onchange = () => {
    $("customDates").style.display =
        dateFilter.value === "custom" ? "block" : "none";

    renderParcels();
};

ownerFilter.onchange = renderParcels;
filterStart.onchange = renderParcels;
filterEnd.onchange = renderParcels;

function resetFilters() {
    dateFilter.value = "all";
    ownerFilter.value = "";
    searchInput.value = "";
    $("customDates").style.display = "none";

    renderParcels();
}

$("resetFilters").onclick = resetFilters;

// РЕЗЕРВНОЕ КОПИРОВАНИЕ

const backupNotice = element("div", {
    background: "#fff7ed",
    color: "#9a3412",
    borderRadius: "10px",
    padding: "10px",
    fontSize: "12px",
    marginBottom: "12px",
    cursor: "pointer"
});

filterPanel.insertAdjacentElement("afterend", backupNotice);
backupNotice.onclick = showDatabaseModal;

function updateBackupNotice() {
    const last = localStorage.getItem("parcels_last_export");
    const changed = localStorage.getItem("parcels_modified");

    backupNotice.style.display =
        ((!last && parcels.length) ||
        (changed && (!last || changed > last)))
            ? "block" : "none";

    backupNotice.textContent =
        "💾 База изменилась. Рекомендуется сохранить резервную копию.";
}

// ОТОБРАЖЕНИЕ

function renderParcels() {
    fillOwners(ownerFilter, ownerFilter.value);

    const q = searchInput.value.toLowerCase().trim();

    const filtered = filterPeriod(
        dateFilter.value,
        filterStart.value,
        filterEnd.value
    ).filter(p =>
        (
            norm(p.barcode).includes(norm(q)) ||
            p.product.toLowerCase().includes(q) ||
            p.owner.toLowerCase().includes(q)
        ) &&
        (!ownerFilter.value || p.owner === ownerFilter.value)
    );

    $("parcelCount").textContent =
        `Найдено: ${filtered.length} из ${parcels.length}`;

    parcelList.innerHTML = "";

    if (!filtered.length) {
        parcelList.textContent = "Товары не найдены";
        return;
    }

    filtered.forEach(p => {
        const card = document.createElement("div");
        card.className = "parcel";

        const row = element("div", {
            display: "flex",
            gap: "8px",
            marginTop: "12px"
        });

        const edit = button("✏️ Редактировать");
        const remove = button("Удалить", "#dc2626");

        [edit,remove].forEach(b => {
            b.style.flex = "1";
            b.style.minWidth = "0";
            b.style.fontSize = "13px";
        });

        edit.onclick = () => editParcel(p);

        remove.onclick = () => {
            if (confirm("Удалить товар?")) {
                parcels = parcels.filter(item => item !== p);
                saveParcels();
                renderParcels();
            }
        };

        row.append(edit, remove);

        card.append(
            element("strong", {}, p.barcode),
            element("p", {}, "📦 Товар: " + p.product),
            element("p", {}, "👤 Кому: " + p.owner),
            element("p", {
                fontSize:"13px",
                opacity:"0.65"
            }, "📅 Добавлено: " + formatDate(p.date)),
            row
        );

        parcelList.appendChild(card);
    });
}

searchInput.oninput = renderParcels;

// СКАЧИВАНИЕ И КОПИРОВАНИЕ

async function saveFile(content, filename, type) {
    const file = new File([content], filename, {type});

    if (navigator.share && navigator.canShare &&
        navigator.canShare({files:[file]})) {

        await navigator.share({files:[file]});
        return;
    }

    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (_) {}
    }

    const area = element("textarea", {
        position:"fixed",
        opacity:"0",
        top:"0",
        left:"0",
        fontSize:"16px"
    });

    area.value = text;

    document.body.appendChild(area);

    area.focus();
    area.select();
    area.setSelectionRange(0,text.length);

    let result = false;

    try {
        result = document.execCommand("copy");
    } catch (_) {}

    area.remove();

    return result;
}

function showDownloadModal() {
    const m = modal(`
        <h2 class="modal-title">📥 Список для карго</h2>

        <label>Выберите период</label>
        <select id="exportPeriod">${periodOptions}</select>

        <div id="exportDates" style="display:none;">
            <label>С какой даты</label>
            <input id="exportStart" type="date">

            <label>По какую дату</label>
            <input id="exportEnd" type="date">
        </div>

        <label>Владелец</label>
        <select id="exportOwner"></select>

        <p id="exportCount"></p>
        <p class="modal-error"></p>

        <div id="exportButtons"
             style="display:grid;gap:8px;"></div>

        <textarea id="copyArea" readonly
            style="display:none;width:100%;height:150px;">
        </textarea>

        <div class="modal-buttons">
            <button class="modal-cancel">Закрыть</button>
        </div>
    `);

    const period = m.querySelector("#exportPeriod");
    const start = m.querySelector("#exportStart");
    const end = m.querySelector("#exportEnd");
    const owner = m.querySelector("#exportOwner");

    [period,start,end,owner].forEach(styleInput);

    period.value = dateFilter.value;
    start.value = filterStart.value;
    end.value = filterEnd.value;

    fillOwners(owner,ownerFilter.value);

    function items() {
        return filterPeriod(
            period.value,start.value,end.value
        ).filter(p => !owner.value || p.owner === owner.value);
    }

    function update() {
        m.querySelector("#exportDates").style.display =
            period.value === "custom" ? "block" : "none";

        m.querySelector("#exportCount").textContent =
            `Товаров: ${items().length}`;

        m.querySelector(".modal-error").textContent = "";
        m.querySelector("#copyArea").style.display = "none";
    }

    function text() {
        if (period.value === "custom" &&
            (!start.value || !end.value || start.value > end.value)) {

            m.querySelector(".modal-error").textContent =
                "Проверьте выбранные даты";

            return null;
        }

        if (!items().length) {
            m.querySelector(".modal-error").textContent =
                "Нет товаров для отправки";

            return null;
        }

        return items().map(p =>
            `${p.barcode} — ${p.product}`
        ).join("\r\n");
    }

    async function copyList(value) {
        if (await copyText(value)) {
            alert("Список скопирован!");
        } else {
            const area = m.querySelector("#copyArea");

            area.style.display = "block";
            area.value = value;
            area.focus();
            area.select();
        }
    }

    const txt = button("📥 Скачать TXT");
    const copy = button("📋 Скопировать список","#059669");
    const share = button("📤 Поделиться текстом","#475569");

    txt.onclick = async () => {
        const value = text();

        if (value === null) return;

        try {
            await saveFile(
                "\uFEFF" + value,
                `Товары для карго ${today()}.txt`,
                "text/plain;charset=utf-8"
            );
        } catch (e) {
            if (e.name !== "AbortError") {
                await copyList(value);
            }
        }
    };

    copy.onclick = async () => {
        const value = text();

        if (value !== null) await copyList(value);
    };

    share.onclick = async () => {
        const value = text();

        if (value === null) return;

        if (navigator.share) {
            try {
                await navigator.share({text:value});
                return;
            } catch (e) {
                if (e.name === "AbortError") return;
            }
        }

        await copyList(value);
    };

    m.querySelector("#exportButtons").append(txt,copy,share);

    [period,start,end,owner].forEach(el => el.onchange = update);

    m.querySelector(".modal-cancel").onclick = () => m.remove();

    update();
}

downloadButton.onclick = showDownloadModal;

// ИМПОРТ И ЭКСПОРТ

function validateDatabase(data) {
    const items = Array.isArray(data) ? data : data?.parcels;

    if (!Array.isArray(items)) {
        throw Error("Неверный формат базы");
    }

    const seen = new Set();
    const result = [];

    for (const p of items) {
        if (!p ||
            typeof p.barcode !== "string" ||
            typeof p.product !== "string" ||
            typeof p.owner !== "string") {

            throw Error("Неверные данные товара");
        }

        const barcode = norm(p.barcode);
        const product = p.product.trim();
        const owner = p.owner.trim();
        const date = p.date || "";

        if (!barcode || !product || !owner) {
            throw Error("Есть незаполненные товары");
        }

        if (date && (
            typeof date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            Number.isNaN(Date.parse(date)) ||
            new Date(date).toISOString().slice(0,10) !== date
        )) {
            throw Error("Неверная дата");
        }

        if (seen.has(barcode)) continue;

        seen.add(barcode);
        result.push({barcode,product,owner,date});
    }

    return result;
}

function importDatabase(replace) {
    const input = document.createElement("input");

    input.type = "file";
    input.accept = ".json,application/json";

    input.onchange = async () => {
        if (!input.files[0]) return;

        try {
            const text = await input.files[0].text();

            const incoming = validateDatabase(
                JSON.parse(text.replace(/^\uFEFF/,""))
            );

            if (replace) {
                if (!confirm(
                    `Заменить текущую базу?\n` +
                    `Сейчас: ${parcels.length}\n` +
                    `В новой базе: ${incoming.length}`
                )) return;

                parcels = incoming;

                saveParcels();
                resetFilters();

                alert("База восстановлена");

            } else {
                const seen = new Set(
                    parcels.map(p => norm(p.barcode))
                );

                let added = 0;
                let skipped = 0;

                for (const p of incoming) {
                    if (seen.has(p.barcode)) {
                        skipped++;
                    } else {
                        seen.add(p.barcode);
                        parcels.push(p);
                        added++;
                    }
                }

                if (added) saveParcels();

                resetFilters();

                alert(
                    `Добавлено: ${added}\n` +
                    `Пропущено повторов: ${skipped}`
                );
            }
        } catch (e) {
            alert("Ошибка импорта: " + e.message);
        }
    };

    input.click();
}

function restoreBackup() {
    const raw = localStorage.getItem("parcels_backup");

    if (!raw) {
        alert("Резервная копия отсутствует");
        return;
    }

    try {
        const backup = validateDatabase(JSON.parse(raw));

        if (!confirm(
            `Восстановить предыдущую базу?\n` +
            `Товаров: ${backup.length}`
        )) return;

        parcels = backup;

        saveParcels();
        resetFilters();

        alert("База восстановлена");

    } catch (_) {
        alert("Не удалось восстановить резервную копию");
    }
}

function showDatabaseModal() {
    const m = modal(`
        <h2 class="modal-title">⚙️ Управление базой</h2>

        <p id="dbInfo"></p>

        <div id="dbButtons"
             style="display:grid;gap:10px;"></div>

        <p style="font-size:12px;color:#64748b;">
            Сохраняйте JSON-файл в память телефона или iCloud.
        </p>

        <div class="modal-buttons">
            <button class="modal-cancel">Закрыть</button>
        </div>
    `);

    function info() {
        const last = localStorage.getItem("parcels_last_export");

        m.querySelector("#dbInfo").textContent =
            `Всего товаров: ${parcels.length}. ` +
            `Последняя копия: ${last
                ? new Date(last).toLocaleString("ru-RU")
                : "Не сохранялась"}`;
    }

    const exp = button("📤 Экспорт полной базы");
    const merge = button("📥 Импорт — объединить базы","#059669");
    const replace = button("📂 Импорт — заменить базу","#d97706");
    const restore = button("↩️ Восстановить предыдущую версию","#475569");

    exp.onclick = async () => {
        try {
            const exportedAt = new Date().toISOString();

            await saveFile(
                JSON.stringify({
                    version:1,
                    exportedAt,
                    parcels
                },null,2),
                `База товаров ${today()}.json`,
                "application/json"
            );

            if (confirm("Файл успешно сохранён на устройстве?")) {
                localStorage.setItem(
                    "parcels_last_export",
                    exportedAt
                );

                updateBackupNotice();
                info();
            }
        } catch (e) {
            if (e.name !== "AbortError") {
                alert("Не удалось сохранить базу");
            }
        }
    };

    merge.onclick = () => {
        importDatabase(false);
        m.remove();
    };

    replace.onclick = () => {
        importDatabase(true);
        m.remove();
    };

    restore.onclick = () => {
        restoreBackup();
        m.remove();
    };

    m.querySelector("#dbButtons").append(exp,merge,replace,restore);

    m.querySelector(".modal-cancel").onclick = () => m.remove();

    info();
}

settingsButton.onclick = showDatabaseModal;

// ПОИСК ПО ШТРИХКОДУ

function scannedParcel(code) {
    code = norm(code);

    const p = parcels.find(item =>
        norm(item.barcode) === code
    );

    if (!p) {
        if (confirm(`Товар ${code} не найден. Добавить?`)) {
            addParcel(code);
        }

        return;
    }

    resetFilters();

    searchInput.value = p.barcode;

    renderParcels();

    const m = modal(`
        <h2 class="modal-title">✅ Товар найден</h2>

        <p id="foundItem" style="white-space:pre-wrap;"></p>

        <div class="modal-buttons">
            <button class="modal-cancel">Закрыть</button>
        </div>
    `);

    m.querySelector("#foundItem").textContent =
        `${p.barcode}\n\n` +
        `📦 Товар: ${p.product}\n` +
        `👤 Владелец: ${p.owner}\n` +
        `📅 Добавлено: ${formatDate(p.date)}`;

    m.querySelector(".modal-cancel").onclick = () => m.remove();
}

// СТРОГОЕ СРАВНЕНИЕ КОДОВ

function difference(a,b) {
    if (a.length !== b.length) return Infinity;

    const prefix = value =>
        value.match(/^[A-Z]+/)?.[0] || "";

    if (prefix(a) !== prefix(b)) return Infinity;

    let errors = 0;

    for (let i=0;i<a.length;i++) {
        if (a[i] !== b[i]) errors++;

        if (errors > 2) return Infinity;
    }

    return errors;
}

function showResults(results, retry = null, recognizedCode = "") {
    const codes = [...results.keys()];

    const exact = parcels.filter(p =>
        codes.includes(norm(p.barcode))
    );

    const similar = parcels.map(p => ({
        parcel:p,
        errors:Math.min(...codes.map(code =>
            difference(code,norm(p.barcode))
        ))
    })).filter(p =>
        p.errors > 0 && p.errors <= 2
    ).sort((a,b) => a.errors-b.errors);

    const m = modal(`
        <h2 class="modal-title">Результат сканирования</h2>

        <div id="matches"
             style="display:grid;gap:8px;"></div>

        <p id="resultMessage" style="font-size:13px;"></p>

        <details id="otherResults" style="margin:12px 0;">
            <summary>Другие варианты распознавания</summary>

            <div id="rawResults"
                 style="display:grid;gap:8px;margin-top:8px;">
            </div>
        </details>

        <label>Проверьте номер</label>
        <input id="selectedCode" placeholder="Выберите или введите номер">

        <div class="modal-buttons">
            <button class="modal-cancel">Отмена</button>
            <button class="modal-next">Найти товар</button>
        </div>

        <div id="retryButtons"
             style="display:grid;gap:8px;margin-top:10px;">
        </div>
    `);

    const input = m.querySelector("#selectedCode");
    const matches = m.querySelector("#matches");
    const raw = m.querySelector("#rawResults");
    const message = m.querySelector("#resultMessage");
    const retryButtons = m.querySelector("#retryButtons");

    styleInput(input);
    if (recognizedCode) input.value = recognizedCode;

    function option(text,code,color,parent) {
        const b = button(text,color);

        b.onclick = () => {
            input.value = code;
        };

        parent.appendChild(b);
    }

    exact.forEach(p => {
        option(
            `✅ ${p.product} — ${p.barcode}`,
            p.barcode,
            "#059669",
            matches
        );
    });

    if (exact.length) {
        message.textContent =
            "Найдены совпадения. Проверьте правильность товара.";

    } else if (similar.length) {
        message.textContent =
            similar.length > 3
                ? "Слишком много похожих товаров. Лучше пересканировать."
                : "Возможные совпадения. Проверьте номер.";

        similar.slice(0,3).forEach(item => {
            option(
                `${item.parcel.product} — ${item.parcel.barcode}` +
                ` (${item.errors} отлич.)`,
                item.parcel.barcode,
                "#d97706",
                matches
            );
        });

    } else {
        message.textContent =
            codes.length
                ? "Проверьте номер или повторите сканирование."
                : "Номер не найден. Выделите область с номером.";

        m.querySelector("#otherResults").open = true;
    }

    const rawCodes = [...results.entries()]
        .filter(([code]) =>
            !exact.some(p => norm(p.barcode) === code)
        )
        .sort((a,b) => b[1]-a[1])
        .slice(0,8);

    if (!rawCodes.length) {
        m.querySelector("#otherResults").style.display = "none";
    }

    rawCodes.forEach(([code,count]) => {
        option(
            code + (count > 1 ? ` — считан ${count} раз` : ""),
            code,
            "#475569",
            raw
        );
    });

    m.querySelector(".modal-next").onclick = () => {
        const code = norm(input.value.trim());

        if (!code) {
            alert("Выберите или введите правильный номер");
            return;
        }

        m.remove();
        scannedParcel(code);
    };

    m.querySelector(".modal-cancel").onclick = () => m.remove();

    if (retry) {
        const b = button("🔍 Точная проверка этого фото","#d97706");

        b.onclick = () => {
            m.remove();
            retry();
        };

        retryButtons.appendChild(b);
    }

    const again = button("📷 Повторить сканирование","#475569");

    again.onclick = () => {
        m.remove();
        openScanner();
    };

    retryButtons.appendChild(again);
}

// ЗАГРУЗКА БИБЛИОТЕК

const scripts = new Map();

function loadScript(url,name) {
    if (window[name]) return Promise.resolve();

    if (!scripts.has(url)) {
        const promise = new Promise((resolve,reject) => {
            const script = document.createElement("script");

            script.src = url;

            script.onload = () => {
                if (window[name]) resolve();
                else reject(Error("Библиотека недоступна"));
            };

            script.onerror = () => {
                script.remove();
                reject(Error("Ошибка загрузки"));
            };

            document.head.appendChild(script);
        }).catch(e => {
            scripts.delete(url);
            throw e;
        });

        scripts.set(url,promise);
    }

    return scripts.get(url);
}

function loadBarcode() {
    return loadScript(
        "./vendor/html5-qrcode.min.js",
        "Html5Qrcode"
    );
}

// OCR НЕ ВЫГРУЖАЕТСЯ ПОСЛЕ КАЖДОГО ФОТО

let ocrSession = null;

function getOCR(progress) {
    if (!ocrSession) {
        const session = {
            progress,
            promise:null
        };

        session.promise = loadScript(
            "./vendor/tesseract.min.js",
            "Tesseract"
        ).then(() =>
            Tesseract.createWorker("eng",1,{
                workerPath: new URL("./vendor/worker.min.js", location.href).href,
                corePath: new URL("./vendor/core", location.href).href,
                langPath: new URL("./vendor/lang", location.href).href,
                workerBlobURL: false,
                logger: message => {
                    if (session.progress) {
                        session.progress(message);
                    }
                }
            })
        ).catch(e => {
            if (ocrSession === session) ocrSession = null;
            throw e;
        });

        ocrSession = session;
    }

    ocrSession.progress = progress;

    return ocrSession;
}

function cancelOCR(session) {
    if (!session) return;

    session.progress = null;

    if (ocrSession === session) ocrSession = null;

    session.promise
        .then(worker => worker.terminate())
        .catch(() => {});
}

// ОБРАБОТКА ФОТО

async function loadPhoto(file) {
    const url = URL.createObjectURL(file);

    try {
        const img = new Image();

        await new Promise((resolve,reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = url;
        });

        const scale = Math.min(
            1,3200/Math.max(img.width,img.height)
        );

        const c = document.createElement("canvas");

        c.width = Math.max(1,Math.round(img.width*scale));
        c.height = Math.max(1,Math.round(img.height*scale));

        c.getContext("2d").drawImage(
            img,0,0,c.width,c.height
        );

        return c;

    } finally {
        URL.revokeObjectURL(url);
    }
}

function crop(source,x,y,w,h) {
    const left = Math.max(0,Math.floor(x));
    const top = Math.max(0,Math.floor(y));
    const right = Math.min(source.width,Math.ceil(x+w));
    const bottom = Math.min(source.height,Math.ceil(y+h));

    const c = document.createElement("canvas");

    c.width = Math.max(1,right-left);
    c.height = Math.max(1,bottom-top);

    c.getContext("2d").drawImage(
        source,left,top,c.width,c.height,
        0,0,c.width,c.height
    );

    return c;
}

function rotate(source) {
    const c = document.createElement("canvas");

    c.width = source.height;
    c.height = source.width;

    const ctx = c.getContext("2d");

    ctx.translate(c.width,0);
    ctx.rotate(Math.PI/2);
    ctx.drawImage(source,0,0);

    return c;
}

function prepare(source,size = 1600,contrast = false) {
    const scale = Math.min(
        2.5,size/Math.max(source.width,source.height)
    );

    const w = Math.max(1,Math.round(source.width*scale));
    const h = Math.max(1,Math.round(source.height*scale));

    const pad = 20;
    const c = document.createElement("canvas");

    c.width = w+pad*2;
    c.height = h+pad*2;

    const ctx = c.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0,0,c.width,c.height);

    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source,pad,pad,w,h);

    if (contrast) {
        const image = ctx.getImageData(0,0,c.width,c.height);

        for (let i=0;i<image.data.length;i+=4) {
            const gray =
                image.data[i]*0.299 +
                image.data[i+1]*0.587 +
                image.data[i+2]*0.114;

            const value = Math.max(
                0,Math.min(255,(gray-128)*1.65+128)
            );

            image.data[i] = value;
            image.data[i+1] = value;
            image.data[i+2] = value;
        }

        ctx.putImageData(image,0,0);
    }

    return {
        canvas:c,
        sx:w/source.width,
        sy:h/source.height,
        pad
    };
}

function extractCodes(text) {
    const codes = new Set();

    for (const line of String(text).toUpperCase().split(/\r?\n/)) {
        const matches = line.match(
            /(?:[A-Z]{2,4}[ \t]*)?\d(?:[ \t]*\d){9,21}/g
        ) || [];

        matches.forEach(value => {
            const code = norm(value);

            if (/^(?:[A-Z]{2,4})?\d{10,22}$/.test(code)) {
                codes.add(code);
            }
        });
    }

    return [...codes];
}

function findRegion(source,data,prepared) {
    const lines = Array.isArray(data.lines) ? data.lines : [];

    const candidates = lines.filter(line =>
        line.bbox &&
        (String(line.text).match(/\d/g)||[]).length >= 5
    );

    candidates.sort((a,b) =>
        (String(b.text).match(/\d/g)||[]).length -
        (String(a.text).match(/\d/g)||[]).length
    );

    if (!candidates.length) return null;

    const box = candidates[0].bbox;

    const x = (box.x0-prepared.pad)/prepared.sx;
    const y = (box.y0-prepared.pad)/prepared.sy;
    const w = (box.x1-box.x0)/prepared.sx;
    const h = (box.y1-box.y0)/prepared.sy;

    if (w <= 0 || h <= 0) return null;

    return crop(
        source,
        x-w*0.25,
        y-h*0.7,
        w*1.5,
        h*2.4
    );
}

// Кадр строго из видимой рамки (учитываем полосы вокруг видео на телефонах).
function liveFrameCanvas(video, frame) {
    if (!video || video.readyState < 2 ||
        !video.videoWidth || !video.videoHeight) return null;
    const vw = video.videoWidth, vh = video.videoHeight;
    // Safari can report an empty overlay while the video is already playing.
    // Use a centered strip of the actual camera frame as a fallback.
    let x = Math.floor(vw * .02), y = Math.floor(vh * .33);
    let w = Math.max(1, Math.floor(vw * .96)), h = Math.max(1, Math.floor(vh * .34));
    if (frame) {
        const vr = video.getBoundingClientRect();
        const fr = frame.getBoundingClientRect();
        if (vr.width && vr.height && fr.width && fr.height) {
            const fit = getComputedStyle(video).objectFit;
            let sx = vr.width / vw, sy = vr.height / vh;
            if (fit === "contain" || fit === "cover" || fit === "scale-down") {
                const scale = fit === "cover" ? Math.max(sx,sy) : Math.min(sx,sy);
                sx = sy = fit === "scale-down" ? Math.min(1,scale) : scale;
            }
            const left = vr.left + (vr.width - vw*sx)/2;
            const top = vr.top + (vr.height - vh*sy)/2;
            const x0 = Math.max(0, Math.floor((fr.left+3-left)/sx));
            const y0 = Math.max(0, Math.floor((fr.top+3-top)/sy));
            const x1 = Math.min(vw, Math.ceil((fr.right-3-left)/sx));
            const y1 = Math.min(vh, Math.ceil((fr.bottom-3-top)/sy));
            if (x1-x0 >= 40 && y1-y0 >= 12) {
                x=x0; y=y0; w=x1-x0; h=y1-y0;
            }
        }
    }
    const c = document.createElement("canvas");
    c.width=w; c.height=h;
    c.getContext("2d").drawImage(video,x,y,w,h,0,0,w,h);
    return c;
}

// Живая камера: не растягиваем кадр и не добавляем яркую белую
// рамку вокруг серого фона. При необходимости убираем неравномерное освещение.
function prepareLiveImage(source, normalizeLight = false) {
    const scale = Math.min(1,1400/source.width,500/source.height);
    if (!normalizeLight && scale === 1) return source;
    const c = document.createElement("canvas");
    c.width = Math.max(1,Math.round(source.width*scale));
    c.height = Math.max(1,Math.round(source.height*scale));
    const ctx = c.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(source,0,0,c.width,c.height);
    if (!normalizeLight) return c;

    const w=c.width, h=c.height, stride=w+1;
    const image=ctx.getImageData(0,0,w,h);
    const gray=new Uint8Array(w*h);
    const sum=new Float64Array((w+1)*(h+1));
    for (let y=0;y<h;y++) {
        let row=0;
        for (let x=0;x<w;x++) {
            const i=y*w+x, j=i*4;
            gray[i]=Math.round(image.data[j]*0.299+
                image.data[j+1]*0.587+image.data[j+2]*0.114);
            row+=gray[i];
            sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row;
        }
    }
    const r=Math.max(6,Math.round(h/7));
    for (let y=0;y<h;y++) {
        const y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);
        for (let x=0;x<w;x++) {
            const x0=Math.max(0,x-r),x1=Math.min(w,x+r+1);
            const average=(sum[y1*stride+x1]-sum[y0*stride+x1]-
                sum[y1*stride+x0]+sum[y0*stride+x0])/((x1-x0)*(y1-y0));
            const i=y*w+x,j=i*4;
            const value=Math.max(0,Math.min(255,235+gray[i]-average));
            image.data[j]=image.data[j+1]=image.data[j+2]=value;
        }
    }
    ctx.putImageData(image,0,0);
    return c;
}

// НОВЫЙ БЫСТРЫЙ СКАНЕР

let readerCounter = 0;

function openScanner(initial = null, autoAccurate = false) {
    const readerId = "reader" + (++readerCounter);

    const m = modal(`
        <h2 class="modal-title">📷 Сканирование товара</h2>

        <div style="position:relative;overflow:hidden;border-radius:12px;">
            <div id="${readerId}" class="camera-reader"></div>
            <div id="aimFrame" aria-hidden="true" style="
                display:none;position:absolute;z-index:5;pointer-events:none;
                top:50%;left:50%;transform:translate(-50%,-50%);
                width:98%;height:auto;aspect-ratio:4.5 / 1;max-height:32%;box-sizing:border-box;
                border:3px solid white;border-radius:12px;
                box-shadow:0 0 0 500px rgba(0,0,0,.42);
            "></div>
        </div>

        <p id="status"
           style="font-size:14px;text-align:center;">
           Выберите способ сканирования
        </p>

        <div style="display:grid;gap:8px;">
            <button id="camera" type="button">
                📷 Включить камеру
            </button>

            <button id="photoButton" type="button">
                🖼️ Выбрать фотографию
            </button>
        </div>

        <input id="photo" type="file"
               accept="image/*" style="display:none;">

        <div id="previewPanel" style="display:none;">

            <p style="font-size:13px;">
                Выделите номер пальцем или используйте всё фото.
            </p>

            <canvas id="preview" style="
                width:100%;
                height:auto;
                display:block;
                touch-action:none;
                border-radius:8px;
            "></canvas>

            <div style="display:flex;gap:8px;margin-top:10px;">
                <button id="rotate" style="flex:1;">
                    ↻ Повернуть
                </button>

                <button id="resetCrop" style="flex:1;">
                    Всё фото
                </button>
            </div>

            <div style="display:grid;gap:8px;margin-top:10px;">

                <button id="fast"
                        style="background:#059669;color:white;">
                    ⚡ Быстрое распознавание
                </button>

                <button id="accurate"
                        style="background:#d97706;color:white;">
                    🔍 Точное распознавание
                </button>

            </div>
        </div>

        <div class="modal-buttons">
            <button class="modal-cancel">Закрыть</button>
        </div>
    `);

    const q = id => m.querySelector("#"+id);

    const status = q("status");
    const preview = q("preview");

    let source = initial;
    let selection = null;
    let pointStart = null;

    let scanner = null;
    let starting = null;
    let session = null;
    let ocrBusy = false;

    let closed = false;
    let busy = false;

    function setBusy(value) {
        busy = value;

        ["camera","photoButton","rotate","resetCrop","fast","accurate"]
            .forEach(id => q(id).disabled = value);
    }

    async function scannerReady() {
        await loadBarcode();

        if (closed) return null;

        if (!scanner) {
            const f = window.Html5QrcodeSupportedFormats;

            const config = f ? {
                formatsToSupport:[
                    f.CODE_128,
                    f.CODE_39,
                    f.CODE_93,
                    f.EAN_13,
                    f.EAN_8,
                    f.ITF,
                    f.CODABAR,
                    f.UPC_A,
                    f.UPC_E
                ]
            } : {};

            scanner = new Html5Qrcode(readerId,config);
        }

        return scanner;
    }

    // OCR выполняется последовательно, не накладывая несколько распознаваний.
    let liveGeneration = 0;
    let liveTimer = null;
    let liveSession = null;
    let liveBusy = false;

    function stopLiveOCR() {
        ++liveGeneration;
        clearTimeout(liveTimer);
        liveTimer = null;
        if (liveSession) {
            if (liveBusy) cancelOCR(liveSession);
            else liveSession.progress = null;
        }
        liveSession = null;
        liveBusy = false;
    }

    function startLiveOCR() {
        stopLiveOCR();
        const generation = liveGeneration;
        const active = () => !closed && generation === liveGeneration &&
            Boolean(scanner) && m.isConnected;
        let recent = [];
        let pass = 0;
        const aim = "Наведите рамку на штрихкод или обычный номер.";

        function schedule(delay) {
            if (active()) liveTimer = setTimeout(tick,delay);
        }

        function reset() {
            recent = [];
        }

        async function tick() {
            if (!active()) return;
            if (document.hidden) {
                reset();
                schedule(600);
                return;
            }
            liveBusy = true;
            try {
                const video = q(readerId)?.querySelector("video");
                const frame = liveFrameCanvas(video,q("aimFrame"));
                if (!frame) {
                    status.textContent = "Ожидаем кадр камеры…";
                    schedule(400);
                    return;
                }
                if (!liveSession) {
                    status.textContent = "Подготавливаем распознавание текста…";
                    liveSession = getOCR(null);
                }
                const worker = await liveSession.promise;
                if (!active()) return;
                const mode = pass++ % 4;
                // В первом проходе сохраняем оригинальные пиксели.
                // Затем меняем сегментацию и компенсируем освещение.
                await worker.setParameters({
                    tessedit_pageseg_mode: mode % 2 === 0 ? "7" : "13",
                    tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
                });
                if (!active()) return;
                const image = prepareLiveImage(frame,mode >= 2);
                status.textContent = "Считываем номер или штрихкод…";
                const result = await worker.recognize(image);
                if (!active()) return;

                const candidates = extractCodes(result.data.text);
                const confidence = Number(result.data.confidence) || 0;
                const exact = candidates.filter(code =>
                    parcels.some(p => norm(p.barcode) === code)
                );
                const unique = candidates.length === 1 ? candidates[0] : "";
                // Совпадение с базой принимаем сразу, но не открываем товар
                // без подтверждения. Не отбрасываем точный номер из-за
                // ненадёжной оценки confidence у Tesseract.
                const code = exact.length === 1 ? exact[0] : unique;
                recent.push(unique);
                if (recent.length > 5) recent.shift();
                const repeated = code ? recent.filter(value => value === code).length : 0;
                if (code && (exact.length === 1 ||
                    (exact.length === 0 && (repeated >= 2 || confidence >= 85)))) {
                    liveBusy = false;
                    await close();
                    showResults(new Map([[code,Math.max(1,repeated)]]), null, code);
                    return;
                }
                status.textContent = unique
                    ? "Проверяем номер: " + unique
                    : "Считываем номер или штрихкод…";
            } catch (error) {
                if (!active()) return;
                console.error("Ошибка распознавания текста камерой",error);
                if (liveSession) cancelOCR(liveSession);
                liveSession = null;
                status.textContent =
                    "Распознавание текста недоступно. Штрихкоды работают; можно выбрать фото.";
                return;
            } finally {
                if (generation === liveGeneration) liveBusy = false;
            }
            schedule(350);
        }

        schedule(250);
    }

    async function stopCamera() {
        stopLiveOCR();
        q("aimFrame").style.display = "none";
        if (starting) {
            try {
                await starting;
            } catch (_) {}

            starting = null;
        }

        if (scanner?.isScanning) {
            try {
                await scanner.stop();
            } catch (_) {}
        }
    }

    async function close() {
        if (closed) return;

        closed = true;

        if (ocrBusy && session) {
            cancelOCR(session);

        } else if (session) {
            session.progress = null;
        }

        await stopCamera();

        if (scanner) {
            try {
                await scanner.clear();
            } catch (_) {}
        }

        m.remove();
    }

    m.querySelector(".modal-cancel").onclick = close;

    m.onclick = event => {
        if (event.target === m) close();
    };

    function draw() {
        if (!source) return;

        const scale = Math.min(
            1,700/Math.max(source.width,source.height)
        );

        preview.width = Math.max(
            1,Math.round(source.width*scale)
        );

        preview.height = Math.max(
            1,Math.round(source.height*scale)
        );

        const ctx = preview.getContext("2d");

        ctx.drawImage(
            source,0,0,preview.width,preview.height
        );

        if (selection) {
            const x = selection.x*preview.width;
            const y = selection.y*preview.height;
            const w = selection.w*preview.width;
            const h = selection.h*preview.height;

            ctx.fillStyle = "rgba(0,0,0,0.35)";

            ctx.fillRect(0,0,preview.width,y);

            ctx.fillRect(
                0,y+h,preview.width,preview.height-y-h
            );

            ctx.fillRect(0,y,x,h);

            ctx.fillRect(
                x+w,y,preview.width-x-w,h
            );

            ctx.strokeStyle = "#22c55e";
            ctx.lineWidth = 3;

            ctx.strokeRect(x,y,w,h);
        }
    }

    function point(e) {
        const r = preview.getBoundingClientRect();

        return {
            x:Math.max(0,Math.min(
                1,(e.clientX-r.left)/r.width
            )),

            y:Math.max(0,Math.min(
                1,(e.clientY-r.top)/r.height
            ))
        };
    }

    preview.onpointerdown = e => {
        if (busy || !source) return;

        pointStart = point(e);

        preview.setPointerCapture(e.pointerId);

        selection = null;

        draw();
    };

    preview.onpointermove = e => {
        if (!pointStart || busy) return;

        const p = point(e);

        selection = {
            x:Math.min(p.x,pointStart.x),
            y:Math.min(p.y,pointStart.y),
            w:Math.abs(p.x-pointStart.x),
            h:Math.abs(p.y-pointStart.y)
        };

        draw();
    };

    preview.onpointerup = () => {
        pointStart = null;

        if (selection &&
            (selection.w < 0.02 || selection.h < 0.02)) {

            selection = null;
        }

        draw();
    };

    preview.onpointercancel = () => {
        pointStart = null;
        selection = null;
        draw();
    };

    q("rotate").onclick = () => {
        if (!source || busy) return;

        source = rotate(source);
        selection = null;
        draw();
    };

    q("resetCrop").onclick = () => {
        selection = null;
        draw();
    };

    q("photoButton").onclick = () => q("photo").click();

    async function handlePhoto(event) {
        const input = event.currentTarget;
        const file = input.files[0];

        if (!file || busy || closed) return;

        setBusy(true);

        try {
            await stopCamera();

            status.textContent = "Подготавливаем фото...";

            source = await loadPhoto(file);

            if (closed) return;

            selection = null;

            q("previewPanel").style.display = "block";

            draw();

            status.textContent =
                "Выберите быстрый или точный режим.";

        } catch (_) {
            status.textContent = "Не удалось открыть фото";

        } finally {
            if (!closed) {
                setBusy(false);
                input.value = "";
            }
        }
    }
    q("photo").onchange = handlePhoto;

    // ПРЯМАЯ КАМЕРА С РАМКОЙ

    function cameraError(error) {
        const detail = String(error?.message || error || "");
        const name = String(error?.name || "") + " " + detail;
        if (/NotAllowed|Permission|denied|SecurityError/i.test(name)) {
            return "Доступ к камере запрещён. Разрешите камеру для сайта в Safari или настройках iPhone.";
        }
        if (/NotReadable|TrackStart|Could not start|AbortError/i.test(name)) {
            return "Не удалось запустить камеру. Выключите фонарик, закройте другие приложения камеры и повторите.";
        }
        if (/NotFound|Overconstrained|DevicesNotFound/i.test(name)) {
            return "Подходящая камера не найдена. Попробуйте выбрать фотографию.";
        }
        return "Не удалось включить камеру: " + (detail || "неизвестная ошибка");
    }

    q("camera").onclick = async () => {
        if (busy || closed || scanner?.isScanning) return;

        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
            status.textContent =
                "Для прямого сканирования нужен HTTPS. Можно выбрать фотографию.";
            return;
        }

        setBusy(true);
        status.textContent = "Подключаем камеру...";
        try {
            await scannerReady();
            if (closed) return;
            q("previewPanel").style.display = "none";

            const onCode = async value => {
                if (closed) return;
                const code = norm(value);
                if (!/^[A-Z0-9]{10,26}$/.test(code)) return;
                await close();
                showResults(new Map([[code,1]]));
            };

            // Сохраняем полнокадровое распознавание; рамка служит для наведения.
            const config = {fps: 10, disableFlip: false};
            try {
                starting = scanner.start(
                    {facingMode: "environment"}, config, onCode, () => {}
                );
                await starting;
            } catch (firstError) {
                if (closed) return;
                const description = String(firstError?.name || "") + " " +
                    String(firstError?.message || firstError);
                if (/NotAllowed|Permission|denied|SecurityError/i.test(description)) {
                    throw firstError;
                }
                // Запасной способ: выбираем камеру из списка устройства.
                starting = null;
                if (scanner.isScanning) await scanner.stop();
                try { await scanner.clear(); } catch (_) {}
                const cameras = await Html5Qrcode.getCameras();
                if (closed) return;
                if (!cameras.length) throw firstError;
                const back = cameras.find(c => /back|rear|environment|задн/i.test(c.label)) ||
                    cameras[cameras.length - 1];
                starting = scanner.start(back.id, config, onCode, () => {});
                await starting;
            }
            if (!closed) {
                q("aimFrame").style.display = "block";
                status.textContent = "Камера включена. Подготавливаем распознавание текста…";
                startLiveOCR();
            }
        } catch (error) {
            q("aimFrame").style.display = "none";
            console.error("Ошибка запуска камеры", error);
            if (!closed) status.textContent = cameraError(error);
        } finally {
            if (!closed) setBusy(false);
        }
    };

    async function barcodeScan(image) {
        await scannerReady();

        if (closed) return null;

        const prepared = prepare(image,2000,false);

        const blob = await new Promise(resolve =>
            prepared.canvas.toBlob(
                resolve,"image/jpeg",0.95
            )
        );

        if (!blob || closed) return null;

        try {
            const value = await scanner.scanFile(
                new File([blob],"barcode.jpg",{
                    type:"image/jpeg"
                }),false
            );

            const code = norm(value);

            return /^[A-Z0-9]{10,26}$/.test(code)
                ? code : null;

        } catch (_) {
            return null;
        }
    }

    async function recognize(accurate = false) {
        if (!source || busy || closed) return;

        setBusy(true);

        const cropped = Boolean(selection);

        const selected = selection
            ? crop(
                source,
                selection.x*source.width,
                selection.y*source.height,
                selection.w*source.width,
                selection.h*source.height
            )
            : source;

        const results = new Map();

        function addCode(code) {
            results.set(
                code,
                (results.get(code)||0)+1
            );
        }

        function exactMatch() {
            return parcels.some(p =>
                results.has(norm(p.barcode))
            );
        }

        try {
            status.textContent = "Считываем штрихкод...";

            try {
                const code = await barcodeScan(selected);

                if (code) addCode(code);

                if (!results.size && !closed) {
                    const second = await barcodeScan(
                        rotate(selected)
                    );

                    if (second) addCode(second);
                }
            } catch (_) {}

            if (closed) return;

            if (!results.size) {
                status.textContent = ocrSession
                    ? "Подготавливаем распознавание..."
                    : "Первичная загрузка OCR...";

                ocrBusy = true;

                session = getOCR(message => {
                    if (!closed &&
                        message.status === "recognizing text") {

                        status.textContent =
                            "Распознаём текст: " +
                            Math.round(message.progress*100) + "%";
                    }
                });

                const worker = await session.promise;

                if (closed) return;

                async function pass(image,mode,contrast) {
                    if (closed) return null;

                    const prepared = prepare(
                        image,
                        accurate ? 2200 : 1600,
                        contrast
                    );

                    await worker.setParameters({
                        tessedit_pageseg_mode:String(mode),
                        tessedit_char_whitelist:
                            "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 "
                    });

                    if (closed) return null;

                    const response = await worker.recognize(
                        prepared.canvas
                    );

                    if (closed) return null;

                    extractCodes(response.data.text)
                        .forEach(addCode);

                    return {
                        data:response.data,
                        prepared
                    };
                }

                const first = await pass(
                    selected,cropped ? 7 : 11,false
                );

                if (!closed && !exactMatch() && first) {
                    const region = findRegion(
                        selected,
                        first.data,
                        first.prepared
                    );

                    if (region) {
                        status.textContent =
                            "Уточняем номер...";

                        await pass(region,7,true);

                    } else if (cropped) {
                        await pass(selected,7,true);
                    }
                }

                // Дополнительные проходы только
                // в режиме точного распознавания

                if (accurate && !closed && !exactMatch()) {
                    if (!cropped) {
                        for (const y of [0,0.28,0.55]) {
                            if (closed || exactMatch()) break;

                            status.textContent =
                                "Проверяем части фото...";

                            const region = crop(
                                selected,
                                0,
                                selected.height*y,
                                selected.width,
                                selected.height*0.45
                            );

                            await pass(region,11,true);
                        }
                    } else {
                        await pass(selected,6,true);
                    }

                    if (!closed && !exactMatch()) {
                        await pass(
                            rotate(selected),
                            cropped ? 7 : 11,
                            true
                        );
                    }
                }

                ocrBusy = false;

                if (session) session.progress = null;
            }

            if (closed) return;

            await close();

            showResults(
                results,
                accurate
                    ? null
                    : () => openScanner(selected,true)
            );

        } catch (e) {
            console.error(e);

            if (ocrBusy && session) {
                cancelOCR(session);
            }

            ocrBusy = false;

            if (!closed) {
                status.textContent =
                    "Не удалось распознать. Попробуйте выделить номер.";
            }

        } finally {
            if (!closed) setBusy(false);
        }
    }

    q("fast").onclick = () => recognize(false);

    q("accurate").onclick = () => recognize(true);

    if (initial) {
        q("previewPanel").style.display = "block";

        draw();

        if (autoAccurate) recognize(true);
    }
}

scanButton.onclick = () => openScanner();

// ЗАПУСК ПРИЛОЖЕНИЯ

renderParcels();
updateBackupNotice();
