/**
 * طبقة البيانات (Data Layer) - نسخة محصّنة للواجهة الأمامية
 * ملاحظة أمنية: الحماية الحقيقية الكاملة (المصادقة، الصلاحيات، تسعير الخدمات،
 * وتشفير كلمات المرور) يجب أن تُنفّذ في الخادم (Backend / Flask) وقاعدة البيانات.
 */

const DB_KEYS = {
    SERVICES: 'platform_services_v3',
    BOOKINGS: 'platform_bookings_v3',
    USERS: 'platform_users_v3',
    CURRENT_USER: 'platform_current_user_v3'
};

const DEFAULT_SERVICES = [
    {
        id: 1,
        title: "استشارة برمجية سريعة",
        description: "مراجعة كود وحل مشاكل برمجية عاجلة.",
        price: 50.0,
        duration: 30
    },
    {
        id: 2,
        title: "تطوير مشروع Flask متكامل",
        description: "بناء هيكل ويب كامل مع قاعدة بيانات.",
        price: 250.0,
        duration: 60
    },
    {
        id: 3,
        title: "استشارة مهنية متقدمة",
        description: "تخطيط هيكلة البرمجيات وقواعد البيانات.",
        price: 150.0,
        duration: 45
    }
];

function isSafeFreelanceInput(value) {
    const trimmed = String(value || '').trim();
    if (trimmed.length < 2 || trimmed.length > 120) return false;
    if (/^\s*(javascript|data|vbscript):/i.test(trimmed)) return false;
    return true;
}

function initDB() {
    if (!localStorage.getItem(DB_KEYS.SERVICES)) {
        localStorage.setItem(DB_KEYS.SERVICES, JSON.stringify(DEFAULT_SERVICES));
    }
    if (!localStorage.getItem(DB_KEYS.BOOKINGS)) {
        localStorage.setItem(DB_KEYS.BOOKINGS, JSON.stringify([]));
    }
    if (!localStorage.getItem(DB_KEYS.USERS)) {
        localStorage.setItem(DB_KEYS.USERS, JSON.stringify([]));
    }
}

initDB();

const API = {
    DB_KEYS,

    // ================= الخدمات =================
    async getServices() {
        const raw = JSON.parse(localStorage.getItem(DB_KEYS.SERVICES)) || [];
        return raw.filter(s => s && typeof s.id !== 'undefined');
    },

    async addService(serviceData) {
        const title = String(serviceData.title || '').trim();
        const description = String(serviceData.description || '').trim();
        const price = Number(serviceData.price);
        const duration = Number(serviceData.duration);

        if (!title || title.length > 100) throw new Error("عنوان الخدمة غير صالح");
        if (!description || description.length > 250) throw new Error("وصف الخدمة غير صالح");
        if (!Number.isFinite(price) || price <= 0 || price > 100000) throw new Error("السعر غير صالح");
        if (!Number.isInteger(duration) || duration < 5 || duration > 600) throw new Error("المدة غير صالحة");

        const services = await this.getServices();
        const newService = {
            id: Date.now(),
            title,
            description,
            price: Number(price.toFixed(2)),
            duration
        };
        services.push(newService);
        localStorage.setItem(DB_KEYS.SERVICES, JSON.stringify(services));
        return newService;
    },

    async deleteService(id) {
        const targetId = Number(id);
        let services = await this.getServices();
        services = services.filter(s => Number(s.id) !== targetId);
        localStorage.setItem(DB_KEYS.SERVICES, JSON.stringify(services));
    },

    // ================= الحجوزات =================
    async getBookings() {
        return JSON.parse(localStorage.getItem(DB_KEYS.BOOKINGS)) || [];
    },

    async createBooking(bookingData) {
        const serviceId = Number(bookingData.serviceId);
        const clientName = String(bookingData.clientName || '').trim();
        const freelanceAccount = String(bookingData.freelanceAccount || '').trim();
        const datetimeStr = String(bookingData.datetime || '').trim();

        if (!clientName || clientName.length < 2 || clientName.length > 80) {
            throw new Error("يرجى إدخال اسم صحيح (من 2 إلى 80 حرفاً)");
        }
        if (!isSafeFreelanceInput(freelanceAccount)) {
            throw new Error("يرجى إدخال حساب أو رابط صحيح على منصة العمل الحر");
        }

        const chosenDate = new Date(datetimeStr);
        if (!datetimeStr || Number.isNaN(chosenDate.getTime())) {
            throw new Error("يرجى اختيار تاريخ ووقت صحيح");
        }
        if (chosenDate.getTime() < Date.now() - 60000) {
            throw new Error("لا يمكن حجز موعد في الماضي");
        }

        const services = await this.getServices();
        const matchedService = services.find(s => Number(s.id) === serviceId);
        if (!matchedService) {
            throw new Error("الخدمة المختارة غير موجودة");
        }

        const bookings = await this.getBookings();
        const newBooking = {
            id: Date.now(),
            serviceId: matchedService.id,
            serviceTitle: matchedService.title,
            price: matchedService.price,
            clientName,
            freelanceAccount,
            datetime: datetimeStr,
            status: 'قيد الانتظار',
            createdAt: new Date().toISOString()
        };

        bookings.unshift(newBooking);
        localStorage.setItem(DB_KEYS.BOOKINGS, JSON.stringify(bookings));
        return newBooking;
    },

    async updateBookingStatus(id, newStatus) {
        const allowedStatuses = ['قيد الانتظار', 'مؤكد', 'مكتمل', 'ملغي'];
        if (!allowedStatuses.includes(newStatus)) {
            throw new Error("حالة الحجز غير مسموحة");
        }
        const targetId = Number(id);
        const bookings = await this.getBookings();
        const index = bookings.findIndex(b => Number(b.id) === targetId);
        if (index !== -1) {
            bookings[index].status = newStatus;
            localStorage.setItem(DB_KEYS.BOOKINGS, JSON.stringify(bookings));
        }
    },

    async deleteBooking(id) {
        const targetId = Number(id);
        let bookings = await this.getBookings();
        bookings = bookings.filter(b => Number(b.id) !== targetId);
        localStorage.setItem(DB_KEYS.BOOKINGS, JSON.stringify(bookings));
    },

    // ================= المستخدمين =================
    async registerUser(userData) {
        const username = String(userData.username || '').trim();
        const email = String(userData.email || '').trim().toLowerCase();
        const password = String(userData.password || '');

        if (username.length < 2 || username.length > 50) throw new Error("اسم المستخدم غير صالح");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("صيغة البريد الإلكتروني غير صحيحة");
        if (password.length < 6) throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");

        const users = JSON.parse(localStorage.getItem(DB_KEYS.USERS)) || [];
        if (users.some(u => u.email === email)) {
            throw new Error("البريد الإلكتروني مسجل مسبقاً");
        }

        const newUser = { id: Date.now(), username, email, password };
        users.push(newUser);
        localStorage.setItem(DB_KEYS.USERS, JSON.stringify(users));
        const safeUser = { id: newUser.id, username: newUser.username, email: newUser.email };
        localStorage.setItem(DB_KEYS.CURRENT_USER, JSON.stringify(safeUser));
        return safeUser;
    },

    async loginUser(email, password) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanPass = String(password || '');
        const users = JSON.parse(localStorage.getItem(DB_KEYS.USERS)) || [];
        const user = users.find(u => u.email === cleanEmail && u.password === cleanPass);
        if (!user) {
            throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة");
        }
        const safeSession = { id: user.id, username: user.username, email: user.email };
        localStorage.setItem(DB_KEYS.CURRENT_USER, JSON.stringify(safeSession));
        return safeSession;
    },

    getCurrentUser() {
        return JSON.parse(localStorage.getItem(DB_KEYS.CURRENT_USER));
    },

    logout() {
        localStorage.removeItem(DB_KEYS.CURRENT_USER);
    }
};