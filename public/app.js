let currentUser = null;
let coursesCache = [];
let workshopsCache = [];

const tokenKey = "viver_token";
const userKey = "viver_user";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getToken() {
  return localStorage.getItem(tokenKey);
}

function saveSession(token, user) {
  localStorage.setItem(tokenKey, token);
  localStorage.setItem(userKey, JSON.stringify(user));
  currentUser = user;
  updateNav();
}

function clearSession() {
  localStorage.removeItem(tokenKey);
  localStorage.removeItem(userKey);
  currentUser = null;
  updateNav();
}

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`
  };
}

let toastTimer = null;
function showMessage(text, type = "success") {
  const modal = $("#authModal");
  const modalOpen = modal && !modal.classList.contains("hidden");

  // Nếu cửa sổ đăng nhập đang mở thì hiện thông báo ngay trong cửa sổ đó
  if (modalOpen) {
    const modalMsg = $("#modalMessage");
    if (modalMsg) {
      modalMsg.textContent = text;
      modalMsg.className = `message ${type === "error" ? "error" : ""}`;
      modalMsg.classList.remove("hidden");
    }
  }

  // Luôn hiện thông báo nổi góc màn hình
  const toast = $("#globalToast");
  if (!toast) return;
  toast.textContent = text;
  toast.className = `toast ${type === "error" ? "error" : ""}`;
  toast.classList.remove("hidden");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 4000);
}

/* Điều khiển cửa sổ nổi Đăng nhập / Đăng ký */
function openAuthModal(tab = "login") {
  const modal = $("#authModal");
  if (!modal) return;
  $("#modalMessage")?.classList.add("hidden");
  switchAuthTab(tab);
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeAuthModal() {
  const modal = $("#authModal");
  if (!modal) return;
  modal.classList.add("hidden");
  document.body.style.overflow = "";
  if (location.hash === "#account") {
    history.replaceState(null, "", window.location.pathname);
  }
}

function switchAuthTab(tab) {
  $$(".modal-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.authTab === tab);
  });
  $$(".auth-pane").forEach(pane => {
    pane.classList.toggle("hidden", pane.dataset.authPane !== tab);
  });
  $("#modalMessage")?.classList.add("hidden");
}

function handleModalBackdrop(event) {
  if (event.target.id === "authModal") {
    closeAuthModal();
  }
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAuthModal();
});

window.addEventListener("hashchange", () => {
  if (location.hash === "#account") openAuthModal("login");
});

async function api(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || "Có lỗi xảy ra.");
  }
  return data;
}

function fillDemo(email, password) {
  const form = $("#loginForm");
  if (!form) return;
  form.email.value = email;
  form.password.value = password;
}

function updateNav() {
  const nav = $("#navActions");
  const adminSection = $("#admin");
  const adminNavLink = $("#adminNavLink");
  const myRegBox = $("#myRegistrations");
  const profileLoginBtn = $("#profileLoginBtn");

  const isAdmin = currentUser?.role === "admin";
  adminSection?.classList.toggle("hidden", !isAdmin);
  adminNavLink?.classList.toggle("hidden", !isAdmin);

  if (!currentUser) {
    if (nav) {
      nav.innerHTML = `
        <button type="button" class="btn ghost" onclick="openAuthModal('login')">Đăng nhập</button>
        <button type="button" class="btn primary" onclick="openAuthModal('register')">Đăng ký</button>
      `;
    }
    $("#profileName").textContent = "Chưa đăng nhập";
    $("#profileRole").textContent = "Vui lòng đăng nhập để chỉnh hồ sơ.";
    $("#profileAvatar").src = "https://ui-avatars.com/api/?name=ViVer&background=165DFF&color=fff";
    $("#profileForm")?.reset();
    myRegBox?.classList.add("hidden");
    profileLoginBtn?.classList.remove("hidden");
    return;
  }

  if (nav) {
    nav.innerHTML = `
      <span class="user-chip">${escapeHtml(currentUser.fullname)} • ${escapeHtml(currentUser.role)}</span>
      <button class="btn danger small" type="button" onclick="logout()">Đăng xuất</button>
    `;
  }

  fillProfile(currentUser);
  myRegBox?.classList.remove("hidden");
  profileLoginBtn?.classList.add("hidden");
}

function fillProfile(user) {
  $("#profileName").textContent = user.fullname || "Người dùng ViVer";
  $("#profileRole").textContent = `${user.email} • ${user.role}`;
  $("#profileAvatar").src =
    user.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(user.fullname || "ViVer")}&background=165DFF&color=fff`;

  const form = $("#profileForm");
  if (!form) return;

  form.avatar.value = user.avatar || "";
  form.fullname.value = user.fullname || "";
  form.phone.value = user.phone || "";
  form.birthday.value = user.birthday || "";
  form.gender.value = user.gender || "";
  form.interests.value = user.interests || "";
  form.skills.value = user.skills || "";
}

function logout() {
  clearSession();
  showMessage("Đã đăng xuất.");
}

$("#menuToggle")?.addEventListener("click", () => {
  $("#menu")?.classList.toggle("show");
});

$("#registerForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;

  try {
    const data = await api("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });

    const registeredEmail = form.email.value;
    form.reset();
    switchAuthTab("login");
    const loginForm = $("#loginForm");
    if (loginForm) loginForm.email.value = registeredEmail;
    showMessage(data.message);
    loadPublicStats();
  } catch (error) {
    showMessage(error.message, "error");
  }
});

$("#loginForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;

  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });

    saveSession(data.token, data.user);
    form.reset();
    closeAuthModal();
    showMessage(data.message);
    await loadProfile();
    await loadMyRegistrations();

    if (data.user.role === "admin") {
      loadAdminStats();
      loadAdminUsers();
    }
  } catch (error) {
    showMessage(error.message, "error");
  }
});

async function sendForgotOtp() {
  const email = $("#forgotEmail").value;
  const msg = $("#forgotMsg");

  try {
    const data = await api("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email })
    });
    msg.textContent = data.message;
  } catch (error) {
    msg.textContent = error.message;
  }
}

async function resetPassword() {
  const email = $("#forgotEmail").value;
  const otp = $("#resetOtp").value;
  const newPassword = $("#newPassword").value;
  const msg = $("#forgotMsg");

  try {
    const data = await api("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp, newPassword })
    });
    msg.textContent = "";
    switchAuthTab("login");
    const loginForm = $("#loginForm");
    if (loginForm) loginForm.email.value = email;
    showMessage(data.message);
  } catch (error) {
    msg.textContent = error.message;
  }
}

async function loadProfile() {
  if (!getToken()) return;

  try {
    const user = await api("/api/profile", { headers: authHeaders() });
    currentUser = user;
    localStorage.setItem(userKey, JSON.stringify(user));
    fillProfile(user);
    updateNav();
  } catch {
    clearSession();
  }
}

async function loadMyRegistrations() {
  if (!getToken()) return;

  try {
    const data = await api("/api/my-registrations", { headers: authHeaders() });
    const cList = $("#myCoursesList");
    const wList = $("#myWorkshopsList");

    if (cList) {
      cList.innerHTML = data.courses.length
        ? data.courses.map(c => `<li>${escapeHtml(c.title)} (${escapeHtml(c.duration)})</li>`).join("")
        : "<li>Chưa đăng ký khóa học nào.</li>";
    }
    if (wList) {
      wList.innerHTML = data.workshops.length
        ? data.workshops.map(w => `<li>${escapeHtml(w.title)} — ${escapeHtml(w.location)}</li>`).join("")
        : "<li>Chưa đăng ký workshop nào.</li>";
    }
  } catch {
    // Bỏ qua nếu phiên hết hạn
  }
}

$("#profileForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!getToken()) {
    openAuthModal("login");
    showMessage("Bạn cần đăng nhập trước.", "error");
    return;
  }

  try {
    const data = await api("/api/profile", {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(Object.fromEntries(new FormData(e.target)))
    });

    currentUser = data.user;
    localStorage.setItem(userKey, JSON.stringify(data.user));
    updateNav();
    showMessage(data.message);
  } catch (error) {
    showMessage(error.message, "error");
  }
});

$("#logoutBtn")?.addEventListener("click", logout);

async function loadPublicStats() {
  try {
    const stats = await api("/api/public/stats");
    $("#statUsers").textContent = stats.users;
    $("#statCourses").textContent = stats.courses;
    $("#statWorkshops").textContent = stats.workshops;
  } catch {
    // Bỏ qua
  }
}

async function loadCourses() {
  coursesCache = await api("/api/courses");
  renderCourses(coursesCache);
  renderAdminCourses(coursesCache);
  loadPublicStats();
  if (currentUser?.role === "admin") loadAdminStats();
}

function renderCourses(courses) {
  const grid = $("#coursesGrid");
  if (!grid) return;

  const keyword = ($("#courseSearch")?.value || "").toLowerCase();
  const category = $("#categoryFilter")?.value || "";

  const filtered = courses.filter(c => {
    const text = `${c.title} ${c.category} ${c.instructor} ${c.description}`.toLowerCase();
    return text.includes(keyword) && (!category || c.category === category);
  });

  if (!filtered.length) {
    grid.innerHTML = `<p class="hint">Không tìm thấy khóa học phù hợp.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      course => `
      <article class="course-card">
        <img src="${escapeHtml(course.image)}" alt="${escapeHtml(course.title)}">
        <div>
          <span class="badge">${escapeHtml(course.category)} • ${escapeHtml(course.level)}</span>
          <h3>${escapeHtml(course.title)}</h3>
          <p>${escapeHtml(course.description || "")}</p>
          <p class="hint">Giảng viên: ${escapeHtml(course.instructor)} • ${escapeHtml(course.duration)}</p>
          <button class="btn primary" type="button" onclick="enrollCourse(${Number(course.id)})">Đăng ký học</button>
        </div>
      </article>
    `
    )
    .join("");
}

async function enrollCourse(id) {
  if (!getToken()) {
    openAuthModal("login");
    showMessage("Vui lòng đăng nhập để đăng ký khóa học.", "error");
    return;
  }

  try {
    const data = await api(`/api/courses/${id}/enroll`, {
      method: "POST",
      headers: authHeaders()
    });
    showMessage(data.message);
    loadMyRegistrations();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

$("#courseSearch")?.addEventListener("input", () => renderCourses(coursesCache));
$("#categoryFilter")?.addEventListener("change", () => renderCourses(coursesCache));

async function loadWorkshops() {
  workshopsCache = await api("/api/workshops");
  renderWorkshops(workshopsCache);
  renderAdminWorkshops(workshopsCache);
  loadPublicStats();
  if (currentUser?.role === "admin") loadAdminStats();
}

function renderWorkshops(workshops) {
  const grid = $("#workshopsGrid");
  if (!grid) return;

  grid.innerHTML = workshops
    .map(w => {
      const remaining = Math.max(0, Number(w.seats) - Number(w.registeredCount || 0));
      return `
        <article class="workshop-card">
          <span>${w.eventTime ? new Date(w.eventTime).toLocaleString("vi-VN") : "Sắp diễn ra"}</span>
          <h3>${escapeHtml(w.title)}</h3>
          <p>${escapeHtml(w.description || "")}</p>
          <p>Diễn giả: ${escapeHtml(w.speaker)}</p>
          <p>Địa điểm: ${escapeHtml(w.location)} • Còn ${remaining}/${Number(w.seats)} chỗ</p>
          <button class="btn light" type="button" ${remaining === 0 ? "disabled" : ""} onclick="registerWorkshop(${Number(w.id)})">
            ${remaining === 0 ? "Đã hết chỗ" : "Đăng ký"}
          </button>
        </article>
      `;
    })
    .join("");
}

async function registerWorkshop(id) {
  if (!getToken()) {
    openAuthModal("login");
    showMessage("Vui lòng đăng nhập để đăng ký workshop.", "error");
    return;
  }

  try {
    const data = await api(`/api/workshops/${id}/register`, {
      method: "POST",
      headers: authHeaders()
    });
    showMessage(data.message);
    loadWorkshops();
    loadMyRegistrations();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

async function loadAdminStats() {
  if (!getToken() || currentUser?.role !== "admin") return;

  try {
    const stats = await api("/api/admin/stats", { headers: authHeaders() });
    $("#adminUsers").textContent = stats.users;
    $("#adminStudents").textContent = stats.students;
    $("#adminCourses").textContent = stats.courses;
    $("#adminWorkshops").textContent = stats.workshops;
  } catch {
    // Bỏ qua
  }
}

async function loadAdminUsers() {
  if (!getToken() || currentUser?.role !== "admin") return;

  try {
    const users = await api("/api/admin/users", { headers: authHeaders() });
    const tbody = $("#usersTable");

    tbody.innerHTML = users
      .map(
        user => `
        <tr>
          <td>${Number(user.id)}</td>
          <td><input value="${escapeHtml(user.fullname || "")}" onchange="updateUserField(${Number(user.id)}, 'fullname', this.value)"></td>
          <td>${escapeHtml(user.email)}</td>
          <td><input value="${escapeHtml(user.phone || "")}" onchange="updateUserField(${Number(user.id)}, 'phone', this.value)"></td>
          <td>
            <select onchange="updateUserField(${Number(user.id)}, 'role', this.value)">
              <option value="student" ${user.role === "student" ? "selected" : ""}>Student</option>
              <option value="instructor" ${user.role === "instructor" ? "selected" : ""}>Instructor</option>
              <option value="admin" ${user.role === "admin" ? "selected" : ""}>Admin</option>
            </select>
          </td>
          <td>
            <select onchange="updateUserField(${Number(user.id)}, 'status', this.value)">
              <option value="active" ${user.status === "active" ? "selected" : ""}>Active</option>
              <option value="locked" ${user.status === "locked" ? "selected" : ""}>Locked</option>
            </select>
          </td>
          <td><button class="btn danger small" type="button" onclick="deleteUser(${Number(user.id)})">Xóa</button></td>
        </tr>
      `
      )
      .join("");
  } catch (error) {
    showMessage(error.message, "error");
  }
}

async function updateUserField(id, field, value) {
  try {
    const data = await api(`/api/admin/users/${id}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ [field]: value })
    });
    showMessage(data.message);
    loadAdminStats();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

async function deleteUser(id) {
  if (!confirm("Bạn có chắc muốn xóa người dùng này?")) return;

  try {
    const data = await api(`/api/admin/users/${id}`, {
      method: "DELETE",
      headers: authHeaders()
    });
    showMessage(data.message);
    loadAdminUsers();
    loadAdminStats();
    loadPublicStats();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

function renderAdminCourses(courses) {
  const tbody = $("#adminCoursesTable");
  if (!tbody) return;

  tbody.innerHTML = courses
    .map(
      c => `
      <tr>
        <td>${Number(c.id)}</td>
        <td>${escapeHtml(c.title)}</td>
        <td>${escapeHtml(c.category)}</td>
        <td>${escapeHtml(c.level)}</td>
        <td>${escapeHtml(c.instructor)}</td>
        <td>
          <div class="action-row">
            <button class="btn ghost small" type="button" onclick="editCourse(${Number(c.id)})">Sửa</button>
            <button class="btn danger small" type="button" onclick="deleteCourse(${Number(c.id)})">Xóa</button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");
}

$("#courseForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const form = e.target;
  const payload = Object.fromEntries(new FormData(form));
  const id = payload.id;
  delete payload.id;

  try {
    const data = await api(id ? `/api/admin/courses/${id}` : "/api/admin/courses", {
      method: id ? "PUT" : "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload)
    });
    showMessage(data.message);
    resetCourseForm();
    loadCourses();
  } catch (error) {
    showMessage(error.message, "error");
  }
});

function editCourse(id) {
  const course = coursesCache.find(c => c.id === id);
  if (!course) return;

  const form = $("#courseForm");
  Object.keys(course).forEach(key => {
    if (form[key]) form[key].value = course[key] || "";
  });
  location.hash = "#admin";
}

function resetCourseForm() {
  const form = $("#courseForm");
  form.reset();
  form.id.value = "";
}

async function deleteCourse(id) {
  if (!confirm("Bạn có chắc muốn xóa khóa học này?")) return;

  try {
    const data = await api(`/api/admin/courses/${id}`, {
      method: "DELETE",
      headers: authHeaders()
    });
    showMessage(data.message);
    loadCourses();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

function renderAdminWorkshops(workshops) {
  const tbody = $("#adminWorkshopsTable");
  if (!tbody) return;

  tbody.innerHTML = workshops
    .map(
      w => `
      <tr>
        <td>${Number(w.id)}</td>
        <td>${escapeHtml(w.title)}</td>
        <td>${escapeHtml(w.speaker)}</td>
        <td>${w.eventTime ? new Date(w.eventTime).toLocaleString("vi-VN") : ""}</td>
        <td>${escapeHtml(w.location)}</td>
        <td>
          <div class="action-row">
            <button class="btn ghost small" type="button" onclick="editWorkshop(${Number(w.id)})">Sửa</button>
            <button class="btn danger small" type="button" onclick="deleteWorkshop(${Number(w.id)})">Xóa</button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");
}

$("#workshopForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const form = e.target;
  const payload = Object.fromEntries(new FormData(form));
  const id = payload.id;
  delete payload.id;

  try {
    const data = await api(id ? `/api/admin/workshops/${id}` : "/api/admin/workshops", {
      method: id ? "PUT" : "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload)
    });
    showMessage(data.message);
    resetWorkshopForm();
    loadWorkshops();
  } catch (error) {
    showMessage(error.message, "error");
  }
});

function editWorkshop(id) {
  const workshop = workshopsCache.find(w => w.id === id);
  if (!workshop) return;

  const form = $("#workshopForm");
  Object.keys(workshop).forEach(key => {
    if (form[key]) form[key].value = workshop[key] || "";
  });
  location.hash = "#admin";
}

function resetWorkshopForm() {
  const form = $("#workshopForm");
  form.reset();
  form.id.value = "";
}

async function deleteWorkshop(id) {
  if (!confirm("Bạn có chắc muốn xóa workshop này?")) return;

  try {
    const data = await api(`/api/admin/workshops/${id}`, {
      method: "DELETE",
      headers: authHeaders()
    });
    showMessage(data.message);
    loadWorkshops();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

$$(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    $$(".tab-btn").forEach(b => b.classList.remove("active"));
    $$(".admin-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    $(`#${btn.dataset.tab}`)?.classList.add("active");
  });
});

function initSession() {
  const savedUser = localStorage.getItem(userKey);
  if (savedUser) {
    try {
      currentUser = JSON.parse(savedUser);
    } catch {
      clearSession();
    }
  }
  updateNav();
}

async function init() {
  initSession();
  if (location.hash === "#account") openAuthModal("login");
  await Promise.all([loadCourses(), loadWorkshops(), loadPublicStats()]);
  if (getToken()) {
    await loadProfile();
    await loadMyRegistrations();
  }
  if (currentUser?.role === "admin") {
    loadAdminStats();
    loadAdminUsers();
  }
}

init();
