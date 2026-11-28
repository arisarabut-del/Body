/* ==========================================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : โหลดสินค้า + ปุ่มกรอง mood   (#filter-bar, #product-list)
   - order.html   : เติมฟอร์มจาก URL + ส่งออเดอร์ (#orderForm, #customerName,
                    #contact, #items, #total, #note)
   - admin.html   : แสดงออเดอร์จาก Google Sheet  (#ordersTable tbody)
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- Config ---------- */
  var PRODUCTS_URL = "products.json";

  var ORDER_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbyjrRLKLR_6MpDf1UfJ2Ju2aLTAZTD9wDiY36irCVPaIp29hH3wqg_At7xweKv5IB_N/exec";

  var ORDERS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTOGcG_AgYPg5xBX7eR5DVdGR78fN3FPJO32gKFp-aVpQVqOFDRW3UeEgHMxFGJEksYaGgYEXYsXP_-/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var TYPE_LABELS = { spray: "สเปรย์", rollon: "โรลออน" };

  /* ---------- Helpers ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatPrice(value) {
    var n = Number(value);
    return isNaN(n) ? String(value) : n.toLocaleString("th-TH");
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  function isValidMood(key) {
    return MOODS.some(function (m) {
      return m.key === key;
    });
  }

  /* ==========================================================================
     1) หน้า product.html
     ========================================================================== */
  function initProductPage() {
    var listEl = document.getElementById("product-list");
    var filterEl = document.getElementById("filter-bar");
    if (!listEl) return;

    var products = [];
    var currentMood = "all";

    // mood เริ่มต้นจาก ?mood=xxx
    var paramMood = (new URLSearchParams(window.location.search).get("mood") || "")
      .toLowerCase();
    if (isValidMood(paramMood)) currentMood = paramMood;

    function buildFilterBar() {
      if (!filterEl) return;
      filterEl.innerHTML = "";

      MOODS.forEach(function (m) {
        var btn = el("button", "filter-btn");
        btn.type = "button";
        btn.setAttribute("data-mood", m.key);

        if (m.key !== "all") {
          btn.classList.add("mood-" + m.key);
          btn.appendChild(el("span", "mood-dot"));
        }
        btn.appendChild(document.createTextNode(m.label));

        btn.addEventListener("click", function () {
          currentMood = m.key;
          updateUrl();
          render();
        });

        filterEl.appendChild(btn);
      });
    }

    function updateUrl() {
      if (!window.history || !window.history.replaceState) return;
      var url = new URL(window.location.href);
      if (currentMood === "all") url.searchParams.delete("mood");
      else url.searchParams.set("mood", currentMood);
      window.history.replaceState(null, "", url.toString());
    }

    function markActiveButton() {
      if (!filterEl) return;
      var buttons = filterEl.querySelectorAll(".filter-btn");
      Array.prototype.forEach.call(buttons, function (btn) {
        var active = btn.getAttribute("data-mood") === currentMood;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function productItemName(p) {
      // ชื่อที่ส่งไปหน้า order เช่น "น้ำหอมฉีดตัว Fresh เล็ก 30ml"
      return p.size ? p.name + " " + p.size : p.name;
    }

    function createCard(p) {
      var card = el("article", "product-card mood-" + p.mood);

      // รูป
      var media = el("div", "product-card__media");
      var img = el("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      media.appendChild(img);
      card.appendChild(media);

      // เนื้อหา
      var body = el("div", "product-card__body");

      var label = el("span", "mood-label");
      label.appendChild(el("span", "mood-dot"));
      label.appendChild(document.createTextNode(moodLabel(p.mood)));
      body.appendChild(label);

      body.appendChild(el("h3", "product-card__title", p.name));

      var typeText = TYPE_LABELS[p.type] || p.type;
      var metaText = p.size ? typeText + " · " + p.size : typeText;
      body.appendChild(el("p", "product-card__meta", metaText));

      // ราคา + ปุ่มสั่งซื้อ
      var footer = el("div", "product-card__footer");

      var price = el("span", "price", formatPrice(p.price));
      price.appendChild(el("small", null, "บาท"));
      footer.appendChild(price);

      var params = new URLSearchParams();
      params.set("item", productItemName(p));
      params.set("price", String(p.price));

      var buy = el("a", "btn btn--gold", "สั่งซื้อ");
      buy.href = "order.html?" + params.toString();
      footer.appendChild(buy);

      body.appendChild(footer);
      card.appendChild(body);

      return card;
    }

    function render() {
      markActiveButton();
      listEl.innerHTML = "";

      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (shown.length === 0) {
        listEl.appendChild(el("p", "text-center", "ไม่พบสินค้าในหมวดนี้"));
        return;
      }

      shown.forEach(function (p) {
        listEl.appendChild(createCard(p));
      });
    }

    buildFilterBar();
    markActiveButton();

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = Array.isArray(data) ? data : [];
        render();
      })
      .catch(function (error) {
        console.error(error);
        listEl.innerHTML = "";
        listEl.appendChild(
          el(
            "p",
            "text-center",
            "โหลดข้อมูลสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง"
          )
        );
      });
  }

  /* ==========================================================================
     2) หน้า order.html
     ========================================================================== */
  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var itemsInput = document.getElementById("items");
    var totalInput = document.getElementById("total");

    // เติมค่าจาก URL ทันทีที่โหลดหน้า (ต้องเติมทั้ง items และ total)
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    if (itemsInput && item) itemsInput.value = item;
    if (totalInput && price) totalInput.value = price;

    function getValue(id) {
      var input = document.getElementById(id);
      return input ? input.value.trim() : "";
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (typeof form.reportValidity === "function" && !form.reportValidity()) {
        return;
      }

      var payload = {
        customerName: getValue("customerName"),
        contact: getValue("contact"),
        items: getValue("items"),
        total: getValue("total"),
        note: getValue("note")
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(ORDER_ENDPOINT, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(() => {
          window.location.href = "thankyou.html";
        })
        .catch((error) => {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ==========================================================================
     3) หน้า admin.html
     ========================================================================== */

  // parse CSV เอง: รองรับ "..." , "" (escape), ขึ้นบรรทัดใหม่ในช่อง, CRLF, BOM
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < text.length; i++) {
      var c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }

    // แถวสุดท้ายที่ไม่มีขึ้นบรรทัดใหม่ปิดท้าย
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    // ตัดแถวว่าง
    return rows.filter(function (r) {
      return r.some(function (cell) {
        return cell.trim() !== "";
      });
    });
  }

  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    var COLUMNS = 6; // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ

    function showMessage(message) {
      tbody.innerHTML = "";
      var tr = el("tr");
      var td = el("td", "text-center", message);
      td.colSpan = COLUMNS;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    function looksLikeHeader(row) {
      // ถ้าช่อง "จำนวนเงินรวม" (คอลัมน์ที่ 5) ไม่ใช่ตัวเลข ถือว่าเป็นหัวตาราง
      var total = (row[4] || "").replace(/[,\s฿บาท]/g, "");
      return total === "" || isNaN(Number(total));
    }

    function renderRows(rows) {
      tbody.innerHTML = "";

      // ล่าสุดขึ้นก่อน (ชีตเพิ่มแถวใหม่ต่อท้ายตามลำดับเวลา จึงกลับลำดับแถว)
      rows
        .slice()
        .reverse()
        .forEach(function (cells) {
          var tr = el("tr");
          for (var i = 0; i < COLUMNS; i++) {
            var value = cells[i] !== undefined ? cells[i] : "";
            if (i === 4 && value !== "" && !isNaN(Number(value))) {
              value = formatPrice(value);
            }
            tr.appendChild(el("td", null, value)); // textContent กัน XSS
          }
          tbody.appendChild(tr);
        });
    }

    showMessage("กำลังโหลดข้อมูล...");

    fetch(ORDERS_CSV_URL, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        if (rows.length > 0 && looksLikeHeader(rows[0])) rows.shift();

        if (rows.length === 0) {
          showMessage("ยังไม่มีรายการสั่งซื้อ");
          return;
        }
        renderRows(rows);
      })
      .catch(function (error) {
        console.error(error);
        showMessage("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง");
      });
  }

  /* ---------- Init (ทำงานเฉพาะหน้าที่มี element ที่เกี่ยวข้อง) ---------- */
  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
