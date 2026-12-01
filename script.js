(() => {
  "use strict";

  const STORAGE_KEY = "idforge.savedCards.v1";
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const MAX_CSV_BYTES = 2 * 1024 * 1024;
  const MAX_CSV_ROWS = 100;
  const defaults = {
    blue: { primary: "#4f46e5", secondary: "#7c3aed", background: "#ffffff" },
    purple: { primary: "#7c3aed", secondary: "#c25bd5", background: "#ffffff" },
    white: { primary: "#495c83", secondary: "#8391ad", background: "#ffffff" },
    dark: { primary: "#c8a562", secondary: "#e4c47d", background: "#202636" },
    green: { primary: "#147a60", secondary: "#38a87c", background: "#ffffff" },
    gradient: { primary: "#cc477c", secondary: "#7150cb", background: "#ffffff" }
  };
  const fieldIds = [
    "studentName", "fatherName", "motherName", "dob", "gender", "bloodGroup",
    "institution", "studentId", "rollNumber", "course", "classYear", "session",
    "admissionNumber", "mobile", "email", "address", "emergency", "validFrom",
    "validUntil", "qrEnabled", "backEnabled", "backAddress", "instructions", "returnInfo"
  ];
  const imageIds = ["studentPhoto", "institutionLogo", "principalSignature", "institutionSeal", "authorizedSignature"];
  const imageLabels = {
    studentPhoto: "student photograph",
    institutionLogo: "institution logo",
    principalSignature: "principal signature",
    institutionSeal: "institution seal",
    authorizedSignature: "authorized signature"
  };
  const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = { images: {}, template: "blue", generated: 0, recent: null, bulkRecords: [] };
  const form = $("#student-form");
  const idCard = $("#idCard");
  const backCard = $("#backCard");
  const flipInner = $("#flipInner");
  const loadingOverlay = $("#loadingOverlay");

  function initialize() {
    if (window.lucide) window.lucide.createIcons();
    $("#footerYear").textContent = new Date().getFullYear();
    setupNavigation();
    setupForm();
    setupTemplates();
    setupDesign();
    setupUploads();
    setupPreviewControls();
    setupExports();
    setupBulkImport();
    renderSavedCards();
    updateDashboard();
    renderPreview();
  }

  function setupNavigation() {
    const menuButton = $(".menu-toggle");
    const links = $(".nav-links");
    menuButton.addEventListener("click", () => {
      const expanded = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!expanded));
      menuButton.setAttribute("aria-label", expanded ? "Open navigation menu" : "Close navigation menu");
      links.classList.toggle("open", !expanded);
      menuButton.innerHTML = `<i data-lucide="${expanded ? "menu" : "x"}"></i>`;
      if (window.lucide) window.lucide.createIcons();
    });
    $$('a[href="#templates"]').forEach((link) => link.addEventListener("click", () => {
      $('.form-tab[data-tab="design"]').click();
    }));
    $$(".nav-links a").forEach((link) => link.addEventListener("click", () => {
      links.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open navigation menu");
      menuButton.innerHTML = '<i data-lucide="menu"></i>';
      if (window.lucide) window.lucide.createIcons();
    }));
  }

  function setupForm() {
    form.addEventListener("input", renderPreview);
    form.addEventListener("change", renderPreview);
    $("#backEnabled").addEventListener("change", () => {
      if (!$("#backEnabled").checked) setCardSide(false);
    });
    $$(".form-tab").forEach((tab) => tab.addEventListener("click", () => {
      $$(".form-tab").forEach((item) => {
        const active = item === tab;
        item.classList.toggle("active", active);
        item.setAttribute("aria-selected", String(active));
      });
      $$(".tab-panel").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === tab.dataset.tab));
    }));
  }

  function getFormData() {
    const data = {};
    fieldIds.forEach((id) => {
      const input = document.getElementById(id);
      data[id] = input.type === "checkbox" ? input.checked : input.value.trim();
    });
    data.template = state.template;
    data.design = {
      primary: $("#primaryColor").value,
      secondary: $("#secondaryColor").value,
      background: $("#backgroundColor").value,
      font: $("#fontStyle").value,
      orientation: $("#orientation").value,
      radius: $("#cornerRadius").value,
      logoSize: $("#logoSize").value,
      photoShape: $("#photoShape").value
    };
    data.images = { ...state.images };
    return data;
  }

  function renderPreview() {
    const data = getFormData();
    setText("#cardInstitution", data.institution || "YOUR INSTITUTION");
    setText("#cardName", data.studentName || "Student Name");
    setText("#cardCourse", data.course || "Course / Department");
    setText("#cardStudentId", data.studentId || "ID-000000");
    setText("#cardRoll", data.rollNumber || "—");
    setText("#cardDob", formatDate(data.dob) || "—");
    setText("#cardBlood", data.bloodGroup || "—");
    setText("#cardSession", data.session || "—");
    setText("#cardEmail", data.email || "student@school.edu");
    setText("#cardMobile", data.mobile || "Contact details");
    setText("#cardValid", formatDate(data.validUntil) || "—");
    setText("#backInstitution", data.institution || "YOUR INSTITUTION");
    setText("#backAddressPreview", data.backAddress || data.address || "Institution address will appear here.");
    setText("#backInstructionsPreview", data.instructions || "This card is non-transferable. If found, please return it to the institution.");
    setText("#backEmergency", data.emergency || "—");
    setText("#backStudentId", data.studentId || "—");
    setText("#backValid", data.validUntil ? `VALID THROUGH ${formatDate(data.validUntil)}` : "VALID CARD");
    setText("#returnPreview", data.returnInfo || "If found, please return to the institution.");

    setImage("#cardPhoto", data.images.studentPhoto, "photo");
    setImage("#cardLogo", data.images.institutionLogo, "logo");
    setImage("#backLogo", data.images.institutionLogo, "logo");
    setImage("#cardSignature", data.images.principalSignature, "signature");
    setImage("#cardSeal", data.images.institutionSeal, "seal");
    setImage("#authorizedSignPreview", data.images.authorizedSignature, "signature");

    const templateClass = `template-${state.template}`;
    [idCard, backCard].forEach((card) => {
      card.classList.remove("template-blue", "template-purple", "template-white", "template-dark", "template-green", "template-gradient");
      card.classList.add(templateClass, data.design.orientation);
      card.style.setProperty("--card-primary", data.design.primary);
      card.style.setProperty("--card-secondary", data.design.secondary);
      card.style.setProperty("--card-background", data.design.background);
      card.style.setProperty("--card-radius", `${data.design.radius}px`);
      card.style.setProperty("--card-logo-size", `${data.design.logoSize}px`);
      card.style.setProperty("--card-font", data.design.font === "Georgia" ? "Georgia, serif" : `"${data.design.font}", sans-serif`);
    });
    $(".student-photo-wrap").classList.remove("shape-circle", "shape-rounded", "shape-square");
    $(".student-photo-wrap").classList.add(`shape-${data.design.photoShape}`);
    flipInner.classList.toggle("landscape", data.design.orientation === "landscape");
    $("#orientationHint").textContent = data.design.orientation === "portrait" ? "Portrait · 54 × 86 mm" : "Landscape · 86 × 54 mm";
    renderQr(data);
  }

  function setText(selector, value) {
    $(selector).textContent = value;
  }

  function setImage(selector, source, kind) {
    const container = $(selector);
    if (!source) {
      const fallback = kind === "photo"
        ? '<i data-lucide="user-round"></i>'
        : kind === "logo"
          ? '<span class="logo-fallback">ID</span>'
          : "";
      container.innerHTML = fallback;
      if (window.lucide && kind === "photo") window.lucide.createIcons({ attrs: { "stroke-width": 1.5 } });
      return;
    }
    const alt = imageLabels[kind === "photo" ? "studentPhoto" : kind === "logo" ? "institutionLogo" : kind === "seal" ? "institutionSeal" : "principalSignature"];
    container.innerHTML = "";
    const image = document.createElement("img");
    image.src = source;
    image.alt = alt;
    container.append(image);
  }

  function renderQr(data) {
    const holder = $("#qrCode");
    holder.innerHTML = "";
    if (!data.qrEnabled) {
      holder.innerHTML = '<span class="qr-placeholder"><i data-lucide="qr-code"></i></span>';
      if (window.lucide) window.lucide.createIcons();
      return;
    }
    if (!window.QRCode) {
      holder.innerHTML = '<span class="qr-placeholder" title="QR code library is unavailable"><i data-lucide="qr-code"></i></span>';
      if (window.lucide) window.lucide.createIcons();
      return;
    }
    const safeId = data.studentId || "not-entered";
    const safeInstitution = data.institution || "not-entered";
    new window.QRCode(holder, {
      text: `IDForge demo card\nStudent ID: ${safeId}\nInstitution: ${safeInstitution}\nReference: IDF-${safeId}`,
      width: 80,
      height: 80,
      colorDark: "#252b40",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.M
    });
  }

  function setupTemplates() {
    $$(".template-option").forEach((option) => option.addEventListener("click", () => {
      applyTemplate(option.dataset.template);
      toast(`${option.querySelector("span:last-child").textContent} selected.`);
    }));
  }

  function applyTemplate(name) {
    if (!defaults[name]) return;
    state.template = name;
    $$(".template-option").forEach((option) => {
      const active = option.dataset.template === name;
      option.classList.toggle("selected", active);
      option.setAttribute("aria-pressed", String(active));
    });
    $("#primaryColor").value = defaults[name].primary;
    $("#secondaryColor").value = defaults[name].secondary;
    $("#backgroundColor").value = defaults[name].background;
    updateColorLabels();
    renderPreview();
  }

  function setupDesign() {
    ["primaryColor", "secondaryColor", "backgroundColor", "fontStyle", "orientation", "cornerRadius", "logoSize", "photoShape"]
      .forEach((id) => document.getElementById(id).addEventListener("input", () => {
        updateColorLabels();
        renderPreview();
      }));
    $("#resetDesign").addEventListener("click", () => {
      $("#fontStyle").value = "Manrope";
      $("#orientation").value = "portrait";
      $("#cornerRadius").value = "20";
      $("#logoSize").value = "38";
      $("#photoShape").value = "circle";
      applyTemplate(state.template);
      toast("Design settings reset to this template.");
    });
  }

  function updateColorLabels() {
    ["primaryColor", "secondaryColor", "backgroundColor"].forEach((id) => {
      const input = document.getElementById(id);
      input.nextElementSibling.textContent = input.value.toUpperCase();
    });
  }

  function setupUploads() {
    $$(".upload-box").forEach((box) => {
      const input = $("input[type=file]", box);
      const key = input.id;
      $$(".browse-upload", box).forEach((button) => button.addEventListener("click", () => input.click()));
      $(".remove-upload", box).addEventListener("click", () => {
        delete state.images[key];
        input.value = "";
        updateUploadBox(box, null);
        setUploadError(box, "");
        renderPreview();
      });
      input.addEventListener("change", () => {
        const file = input.files[0];
        if (file) readImage(file, key, box);
      });
      box.addEventListener("dragover", (event) => {
        event.preventDefault();
        box.classList.add("dragging");
      });
      box.addEventListener("dragleave", () => box.classList.remove("dragging"));
      box.addEventListener("drop", (event) => {
        event.preventDefault();
        box.classList.remove("dragging");
        const file = event.dataTransfer.files[0];
        if (file) readImage(file, key, box);
      });
    });

    ["principalSignature", "institutionSeal", "authorizedSignature"].forEach((id) => {
      const input = document.getElementById(id);
      input.addEventListener("change", () => {
        if (input.files[0]) readImage(input.files[0], id, input.closest(".field"), true);
      });
    });
  }

  function readImage(file, key, container, isSignature = false) {
    const errorBox = isSignature ? null : $(".upload-error", container);
    if (!allowedImageTypes.includes(file.type)) {
      reportUploadError(errorBox, "Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reportUploadError(errorBox, "That image is over 5 MB. Please choose a smaller file.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reportUploadError(errorBox, `We couldn't read the ${imageLabels[key]}. Please try another file.`);
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reportUploadError(errorBox, `We couldn't open the ${imageLabels[key]}. Please try another image.`);
      image.onload = () => {
        const maxEdge = isSignature ? 1000 : 1400;
        const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reportUploadError(errorBox, "Image editing isn't available in this browser.");
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
        state.images[key] = canvas.toDataURL(mime, .9);
        if (container.classList.contains("upload-box")) updateUploadBox(container, state.images[key]);
        else updateSignatureLabel(container, file.name);
        showUploadError(errorBox, "");
        renderPreview();
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function updateUploadBox(box, source) {
    const preview = $(".upload-preview", box);
    const copy = $(".upload-copy", box);
    const actions = $(".upload-actions", box);
    if (source) {
      const image = document.createElement("img");
      image.src = source;
      image.alt = box.dataset.upload === "photo" ? "Selected student photo" : "Selected institution logo";
      preview.replaceChildren(image);
      copy.classList.add("hidden");
      actions.classList.remove("hidden");
    } else {
      preview.innerHTML = box.dataset.upload === "photo" ? '<i data-lucide="user-round"></i>' : '<i data-lucide="image"></i>';
      copy.classList.remove("hidden");
      actions.classList.add("hidden");
      if (window.lucide) window.lucide.createIcons();
    }
  }

  function updateSignatureLabel(field, fileName) {
    const text = $("label.mini-upload span", field);
    if (text) text.textContent = fileName;
  }

  function setUploadError(box, message) {
    showUploadError($(".upload-error", box), message);
  }

  function showUploadError(errorBox, message) {
    if (errorBox) errorBox.textContent = message;
  }

  function reportUploadError(errorBox, message) {
    if (errorBox) showUploadError(errorBox, message);
    else toast(message, true);
  }

  function setupPreviewControls() {
    $("#flipButton").addEventListener("click", () => setCardSide(!flipInner.classList.contains("show-back")));
    $$(".view-toggle button").forEach((button) => button.addEventListener("click", () => setCardSide(button.dataset.view === "back")));
  }

  function setCardSide(showBack) {
    if (showBack && !$("#backEnabled").checked) {
      toast("Turn on “Include a back side” in the Back tab first.", true);
      return;
    }
    flipInner.classList.toggle("show-back", showBack);
    $("#previewSideLabel").textContent = showBack ? "BACK SIDE" : "FRONT SIDE";
    $("#flipButton span").textContent = showBack ? "Preview front" : "Preview back";
    $("#flipButton").setAttribute("aria-label", showBack ? "Show card front" : "Show card back");
    $$(".view-toggle button").forEach((button) => button.classList.toggle("active", button.dataset.view === (showBack ? "back" : "front")));
  }

  function setupExports() {
    $("#downloadPng").addEventListener("click", () => exportCard("png"));
    $$(".export-button").forEach((button) => button.addEventListener("click", () => exportCard(button.dataset.format)));
    $("#saveCard").addEventListener("click", saveCard);
  }

  function validateForm() {
    let firstInvalid = null;
    $$(".field-error").forEach((node) => { node.textContent = ""; });
    $$(".invalid").forEach((node) => node.classList.remove("invalid"));
    const required = [
      ["studentName", "Please enter the student's full name."],
      ["institution", "Please add the school or institution name."],
      ["studentId", "Please enter a student ID."]
    ];
    required.forEach(([id, message]) => {
      const input = document.getElementById(id);
      if (!input.value.trim()) markInvalid(input, message, () => { firstInvalid = firstInvalid || input; });
    });

    const email = $("#email");
    if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) {
      markInvalid(email, "Please enter a valid email address.", () => { firstInvalid = firstInvalid || email; });
    }
    const mobile = $("#mobile");
    if (mobile.value.trim() && !/^\+?[0-9\s().-]{7,20}$/.test(mobile.value.trim())) {
      markInvalid(mobile, "Please enter a valid phone number.", () => { firstInvalid = firstInvalid || mobile; });
    }
    const emergency = $("#emergency");
    if (emergency.value.trim() && !/^\+?[0-9\s().-]{7,20}$/.test(emergency.value.trim())) {
      markInvalid(emergency, "Please enter a valid emergency contact.", () => { firstInvalid = firstInvalid || emergency; });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dob = $("#dob");
    if (dob.value && new Date(`${dob.value}T00:00:00`) > today) {
      markInvalid(dob, "Date of birth cannot be in the future.", () => { firstInvalid = firstInvalid || dob; });
    }
    const from = $("#validFrom");
    const until = $("#validUntil");
    if (from.value && until.value && new Date(`${until.value}T00:00:00`) < new Date(`${from.value}T00:00:00`)) {
      markInvalid(until, "The end date must be on or after the start date.", () => { firstInvalid = firstInvalid || until; });
    }
    return firstInvalid;
  }

  function markInvalid(input, message, setFirst) {
    input.classList.add("invalid");
    const field = input.closest(".field");
    const error = field && $(".field-error", field);
    if (error) error.textContent = message;
    input.setAttribute("aria-invalid", "true");
    input.addEventListener("input", () => {
      input.classList.remove("invalid");
      input.removeAttribute("aria-invalid");
      if (error) error.textContent = "";
    }, { once: true });
    setFirst();
  }

  async function exportCard(format) {
    const invalid = validateForm();
    if (invalid) {
      activateTabFor(invalid);
      invalid.focus();
      toast("A few required details need your attention.", true);
      return;
    }
    if (!window.html2canvas) {
      toast("The export tool couldn't load. Check your connection and try again.", true);
      return;
    }
    if (format === "pdf" && !window.jspdf) {
      toast("The PDF export tool couldn't load. Check your connection and try again.", true);
      return;
    }
    const data = getFormData();
    const side = flipInner.classList.contains("show-back") && data.backEnabled ? "back" : "front";
    const filename = safeFilename(data.studentName || "student-id");
    $("#loadingText").textContent = format === "pdf" ? "Preparing your PDF…" : `Preparing your ${format.toUpperCase()}…`;
    loadingOverlay.classList.remove("hidden");
    try {
      await document.fonts.ready;
      if (format === "pdf" && data.backEnabled) {
        const frontCanvas = await captureCard(idCard);
        const reverseCanvas = await captureCard(backCard);
        const pdf = new window.jspdf.jsPDF({ orientation: data.design.orientation === "portrait" ? "portrait" : "landscape", unit: "mm", format: data.design.orientation === "portrait" ? [54, 86] : [86, 54] });
        pdf.addImage(frontCanvas.toDataURL("image/png"), "PNG", 0, 0, ...pdfDimensions(data.design.orientation));
        pdf.addPage(data.design.orientation === "portrait" ? [54, 86] : [86, 54], data.design.orientation);
        pdf.addImage(reverseCanvas.toDataURL("image/png"), "PNG", 0, 0, ...pdfDimensions(data.design.orientation));
        pdf.save(`${filename}.pdf`);
      } else {
        const target = side === "back" ? backCard : idCard;
        const canvas = await captureCard(target);
        const mime = format === "jpg" ? "image/jpeg" : "image/png";
        const dataUrl = canvas.toDataURL(mime, .94);
        const extension = format === "jpg" ? "jpg" : "png";
        if (format === "pdf") {
          if (!window.jspdf) throw new Error("The PDF export library is unavailable.");
          const orientation = data.design.orientation;
          const pdf = new window.jspdf.jsPDF({ orientation, unit: "mm", format: orientation === "portrait" ? [54, 86] : [86, 54] });
          pdf.addImage(dataUrl, "PNG", 0, 0, ...pdfDimensions(orientation));
          pdf.save(`${filename}${side === "back" ? "-back" : ""}.pdf`);
        } else {
          downloadDataUrl(dataUrl, `${filename}${side === "back" ? "-back" : ""}.${extension}`);
        }
      }
      state.generated += 1;
      state.recent = new Date();
      updateDashboard();
      toast(`${format.toUpperCase()} downloaded. Your card is ready.`);
    } catch (error) {
      console.error("IDForge export failed:", error);
      toast(error.message || "We couldn't export this card. Please try again.", true);
    } finally {
      loadingOverlay.classList.add("hidden");
    }
  }

  function pdfDimensions(orientation) {
    return orientation === "portrait" ? [54, 86] : [86, 54];
  }

  async function captureCard(card) {
    const clone = card.cloneNode(true);
    clone.style.position = "fixed";
    clone.style.left = "-10000px";
    clone.style.top = "0";
    clone.style.width = `${card.offsetWidth}px`;
    clone.style.height = `${card.offsetHeight}px`;
    clone.style.transform = "none";
    clone.style.backfaceVisibility = "visible";
    clone.style.zIndex = "-1";
    document.body.append(clone);
    try {
      return await window.html2canvas(clone, {
        scale: 3,
        backgroundColor: null,
        useCORS: true,
        logging: false,
        width: card.offsetWidth,
        height: card.offsetHeight,
        windowWidth: Math.max(document.documentElement.clientWidth, 1200)
      });
    } finally {
      clone.remove();
    }
  }

  function downloadDataUrl(url, name) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  }

  function safeFilename(name) {
    return (name || "student-id").normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "student-id";
  }

  function activateTabFor(input) {
    const panel = input.closest(".tab-panel");
    if (panel) {
      const tab = $(`.form-tab[data-tab="${panel.dataset.panel}"]`);
      if (tab) tab.click();
    }
  }

  function getSavedCards() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(stored) ? stored : [];
    } catch (error) {
      console.error("IDForge could not read saved cards:", error);
      toast("Saved cards could not be read from this browser.", true);
      return [];
    }
  }

  function writeSavedCards(cards) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
      return true;
    } catch (error) {
      console.error("IDForge could not save cards:", error);
      toast("This browser's storage is full. Remove large images or delete an old card and try again.", true);
      return false;
    }
  }

  function saveCard() {
    const invalid = validateForm();
    if (invalid) {
      activateTabFor(invalid);
      invalid.focus();
      toast("Add the required details before saving your card.", true);
      return;
    }
    const data = getFormData();
    const cards = getSavedCards();
    const record = {
      id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: data.studentName,
      institution: data.institution,
      updatedAt: new Date().toISOString(),
      data
    };
    cards.unshift(record);
    if (!writeSavedCards(cards)) return;
    state.recent = new Date();
    renderSavedCards();
    updateDashboard();
    toast("Saved in this browser. You can reopen it anytime.");
  }

  function renderSavedCards() {
    const container = $("#savedCards");
    const cards = getSavedCards();
    if (!cards.length) {
      container.innerHTML = '<div class="empty-state"><span class="empty-icon"><i data-lucide="id-card"></i></span><h3>Your collection starts here</h3><p>Save a design from the editor and it will be waiting for you here.</p><a href="#create" class="text-button">Create your first card <i data-lucide="arrow-right"></i></a></div>';
      if (window.lucide) window.lucide.createIcons();
      return;
    }
    container.innerHTML = cards.map((card) => {
      const data = card.data || {};
      const design = data.design || {};
      const theme = `template-${escapeAttribute(data.template || "blue")}`;
      const orientation = design.orientation === "landscape" ? "landscape" : "portrait";
      const image = data.images && data.images.studentPhoto
        ? `<img src="${escapeAttribute(data.images.studentPhoto)}" alt="" class="saved-photo">`
        : '<i data-lucide="user-round"></i>';
      return `<article class="saved-card" data-card-id="${escapeAttribute(card.id)}">
        <div class="saved-card-art"><div class="id-card ${theme} ${orientation}" style="--card-primary:${escapeAttribute(design.primary || "#4f46e5")};--card-secondary:${escapeAttribute(design.secondary || "#7c3aed")};--card-background:${escapeAttribute(design.background || "#fff")}"><div class="card-design-orb"></div><div class="card-front-content"><div class="card-brand-row"><div class="card-logo-slot">${data.images && data.images.institutionLogo ? `<img src="${escapeAttribute(data.images.institutionLogo)}" alt="">` : '<span class="logo-fallback">ID</span>'}</div><div class="card-institution-wrap"><div class="card-institution">${escapeHtml(data.institution || "YOUR INSTITUTION")}</div><div class="card-type">STUDENT IDENTITY CARD</div></div></div><div class="card-main"><div class="student-photo-wrap"><div class="student-photo">${image}</div></div><div class="student-details"><h3>${escapeHtml(data.studentName || "Student Name")}</h3><p class="course-line">${escapeHtml(data.course || "Course / Department")}</p><div class="student-id-pill"><span>ID</span><strong>${escapeHtml(data.studentId || "ID-000000")}</strong></div></div></div><div class="card-bottom"><span class="card-contact">${escapeHtml(data.email || "")}</span></div><div class="card-footer-strip"></div></div></div>
        <div class="saved-card-info"><h3>${escapeHtml(card.name || "Student ID")}</h3><p>${escapeHtml(card.institution || "Institution")} · Saved ${escapeHtml(formatSavedDate(card.updatedAt))}</p></div>
        <div class="saved-card-actions"><button type="button" data-action="edit">Open & edit</button><button type="button" data-action="delete" class="delete-saved">Delete</button></div>
      </article>`;
    }).join("");
    if (window.lucide) window.lucide.createIcons();
    $$(".saved-card", container).forEach((cardElement) => {
      const id = cardElement.dataset.cardId;
      $("button[data-action=edit]", cardElement).addEventListener("click", () => openSavedCard(id));
      $("button[data-action=delete]", cardElement).addEventListener("click", () => deleteSavedCard(id));
    });
  }

  function openSavedCard(id) {
    const record = getSavedCards().find((card) => card.id === id);
    if (!record) {
      toast("That saved card could not be found.", true);
      renderSavedCards();
      return;
    }
    loadCardData(record.data);
    setCardSide(false);
    $("#create").scrollIntoView({ behavior: "smooth" });
    toast("Design opened in the editor.");
  }

  function deleteSavedCard(id) {
    const cards = getSavedCards().filter((card) => card.id !== id);
    if (!writeSavedCards(cards)) return;
    renderSavedCards();
    updateDashboard();
    toast("Saved card removed from this browser.");
  }

  function loadCardData(data) {
    if (!data) return;
    fieldIds.forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      if (input.type === "checkbox") input.checked = Boolean(data[id]);
      else input.value = data[id] || "";
    });
    state.images = { ...(data.images || {}) };
    imageIds.slice(0, 2).forEach((id) => {
      const box = document.querySelector(`.upload-box input#${id}`)?.closest(".upload-box");
      if (box) updateUploadBox(box, state.images[id] || null);
    });
    ["principalSignature", "institutionSeal", "authorizedSignature"].forEach((id) => {
      const field = document.getElementById(id).closest(".field");
      const label = $("label.mini-upload span", field);
      if (label) label.textContent = state.images[id] ? "Image selected" : id === "authorizedSignature" ? "Choose signature image" : "Choose image";
    });
    const design = data.design || {};
    $("#fontStyle").value = design.font || "Manrope";
    $("#orientation").value = design.orientation || "portrait";
    $("#cornerRadius").value = design.radius || "20";
    $("#logoSize").value = design.logoSize || "38";
    $("#photoShape").value = design.photoShape || "circle";
    const template = defaults[data.template] ? data.template : "blue";
    state.template = template;
    const colors = defaults[template];
    $("#primaryColor").value = design.primary || colors.primary;
    $("#secondaryColor").value = design.secondary || colors.secondary;
    $("#backgroundColor").value = design.background || colors.background;
    $$(".template-option").forEach((option) => option.classList.toggle("selected", option.dataset.template === template));
    updateColorLabels();
    renderPreview();
  }

  function setupBulkImport() {
    const input = $("#csvFile");
    const dropzone = $("#csvDropzone");
    dropzone.addEventListener("click", (event) => {
      if (!event.target.closest(".text-button")) input.click();
    });
    input.addEventListener("change", () => {
      if (input.files[0]) importCsv(input.files[0]);
      input.value = "";
    });
    dropzone.addEventListener("dragover", (event) => { event.preventDefault(); dropzone.classList.add("dragging"); });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragging"));
    dropzone.addEventListener("drop", (event) => {
      event.preventDefault();
      dropzone.classList.remove("dragging");
      if (event.dataTransfer.files[0]) importCsv(event.dataTransfer.files[0]);
    });
    $("#showCsvExample").addEventListener("click", () => {
      const example = $("#csvExample");
      const expanded = !example.classList.contains("hidden");
      example.classList.toggle("hidden", expanded);
      $("#showCsvExample").innerHTML = expanded ? 'View format <i data-lucide="chevron-down"></i>' : 'Hide format <i data-lucide="chevron-up"></i>';
      $("#showCsvExample").setAttribute("aria-expanded", String(!expanded));
      if (window.lucide) window.lucide.createIcons();
    });
    $("#downloadSample").addEventListener("click", (event) => {
      event.preventDefault();
      const csv = "studentName,studentId,institution,course,rollNumber,email\nAlex Morgan,NF-2025-084,Northfield College,Design & Technology,24,alex@northfield.edu";
      downloadDataUrl(`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`, "idforge-student-sample.csv");
    });
  }

  function importCsv(file) {
    const output = $("#bulkResults");
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      showBulkError("Please choose a CSV file.");
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      showBulkError("That CSV is over 2 MB. Please choose a smaller file.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => showBulkError("We couldn't read that CSV. Please try another file.");
    reader.onload = () => {
      try {
        const rows = parseCsv(String(reader.result || ""));
        if (rows.length < 2) throw new Error("Add a header row and at least one student record.");
        const headers = rows[0].map((header) => header.trim().toLowerCase().replace(/[\s-]+/g, ""));
        const required = ["studentname", "studentid", "institution"];
        const missing = required.filter((header) => !headers.includes(header));
        if (missing.length) throw new Error(`Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`);
        const allRecords = rows.slice(1).filter((row) => row.some((value) => value.trim()));
        const records = allRecords.slice(0, MAX_CSV_ROWS);
        state.bulkRecords = records.map((row, index) => {
          const record = {};
          headers.forEach((header, column) => { record[header] = (row[column] || "").trim(); });
          const issues = [];
          required.forEach((field) => { if (!record[field]) issues.push(`Missing ${field}`); });
          if (record.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(record.email)) issues.push("Invalid email");
          return { index, record, issues };
        });
        if (!state.bulkRecords.length) throw new Error("No student records were found in this CSV.");
        renderBulkResults();
        output.classList.remove("hidden");
        if (allRecords.length > MAX_CSV_ROWS) toast(`Showing the first ${MAX_CSV_ROWS} records. Please split larger rosters into separate files.`);
      } catch (error) {
        showBulkError(error.message);
      }
    };
    reader.readAsText(file);
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (char === '"') {
        if (quoted && text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = !quoted;
      } else if (char === "," && !quoted) {
        row.push(cell);
        cell = "";
      } else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && text[i + 1] === "\n") i += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else cell += char;
    }
    if (quoted) throw new Error("The CSV has an unclosed quoted field. Check the formatting and try again.");
    if (cell.length || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  function renderBulkResults() {
    const validCount = state.bulkRecords.filter((item) => !item.issues.length).length;
    const rows = state.bulkRecords.map(({ index, record, issues }) => `<tr class="${issues.length ? "invalid-row" : ""}">
      <td>${escapeHtml(record.studentname || "—")}</td><td>${escapeHtml(record.studentid || "—")}</td><td>${issues.length ? escapeHtml(issues.join(", ")) : "Ready"}</td>
      <td><button type="button" data-bulk-action="preview" data-index="${index}" ${issues.length ? "disabled" : ""}>Preview</button></td>
    </tr>`).join("");
    $("#bulkResults").innerHTML = `<div class="bulk-summary"><span>${state.bulkRecords.length} students imported</span><span>${validCount} ready · ${state.bulkRecords.length - validCount} need attention</span></div>
      <div class="bulk-table-wrap"><table class="bulk-table"><thead><tr><th>STUDENT</th><th>ID</th><th>STATUS</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
    $$("[data-bulk-action=preview]", $("#bulkResults")).forEach((button) => button.addEventListener("click", () => previewBulkRecord(Number(button.dataset.index))));
  }

  function previewBulkRecord(index) {
    const item = state.bulkRecords[index];
    if (!item || item.issues.length) return;
    const record = item.record;
    loadCardData({
      studentName: record.studentname || "",
      studentId: record.studentid || "",
      institution: record.institution || "",
      course: record.course || "",
      rollNumber: record.rollnumber || "",
      email: record.email || "",
      session: record.session || "",
      classYear: record.classyear || "",
      ...Object.fromEntries(fieldIds.filter((id) => ["qrEnabled", "backEnabled"].includes(id)).map((id) => [id, document.getElementById(id).checked])),
      template: state.template,
      images: {},
      design: getFormData().design
    });
    setCardSide(false);
    $("#create").scrollIntoView({ behavior: "smooth" });
    toast("Student loaded into the live preview. Download their card from the editor.");
  }

  function showBulkError(message) {
    const output = $("#bulkResults");
    output.innerHTML = `<p class="bulk-error">${escapeHtml(message)}</p>`;
    output.classList.remove("hidden");
  }

  function updateDashboard() {
    const savedCount = getSavedCards().length;
    $("#statGenerated").textContent = String(state.generated);
    $("#statSaved").textContent = String(savedCount);
    $("#statRecent").textContent = state.recent ? "Just now" : savedCount ? "Saved" : "—";
    $("#recentActivity").textContent = state.recent ? "A card was just created" : savedCount ? "Your cards are ready to reopen" : "Your next creation is a click away";
  }

  function toast(message, error = false) {
    const region = $("#toastRegion");
    const item = document.createElement("div");
    item.className = `toast${error ? " error" : ""}`;
    item.innerHTML = `<i data-lucide="${error ? "circle-alert" : "circle-check"}"></i><span></span>`;
    $("span", item).textContent = message;
    region.append(item);
    if (window.lucide) window.lucide.createIcons();
    window.setTimeout(() => item.remove(), 3800);
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en", { month: "short", day: "2-digit", year: "numeric" }).format(date).toUpperCase();
  }

  function formatSavedDate(value) {
    if (!value) return "recently";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "recently" : new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, "&#96;");
  }

  initialize();
})();
