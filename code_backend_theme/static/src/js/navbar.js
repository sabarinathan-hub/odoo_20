import { NavBar } from "@web/webclient/navbar/navbar";
import { patch } from "@web/core/utils/patch";
import { browser } from "@web/core/browser/browser";
import { post } from "@web/core/network/http_service";
import { redirect } from "@web/core/utils/urls";
import { user } from "@web/core/user";
import { onMounted, onWillUnmount, proxy } from "@odoo/owl";

const ICON_PATH = "/code_backend_theme/static/src/img/icons/";
const STORAGE_KEY = "code_backend_theme.sidebar_collapsed";
const MOBILE_BREAKPOINT = 992;

// icon file  ->  [menu xmlids..., lowercase english names...]
const ICONS = {
    discuss: ["mail.menu_root_discuss", "discuss"],
    contacts: ["contacts.menu_contacts", "contacts"],
    calendar: ["calendar.mail_menu_calendar", "calendar"],
    crm: ["crm.crm_menu_root", "crm"],
    sales: ["sale.menu_sale_root", "sale.sale_menu_root", "sales"],
    invoicing: ["account.menu_finance", "account_accountant.menu_accounting", "invoicing", "accounting"],
    purchase: ["purchase.menu_purchase_root", "purchase"],
    inventory: ["stock.menu_stock_root", "inventory"],
    manufacturing: ["mrp.menu_mrp_root", "manufacturing"],
    project: ["project.menu_main_pm", "project"],
    timesheets: ["hr_timesheet.menu_timesheet_root", "hr_timesheet.timesheet_menu_root", "timesheets"],
    employees: ["hr.menu_hr_root", "employees"],
    recruitment: ["hr_recruitment.menu_hr_recruitment_root", "recruitment"],
    time_off: ["hr_holidays.menu_hr_holidays_root", "time off"],
    attendances: ["hr_attendance.menu_hr_attendance_root", "attendances"],
    expenses: ["hr_expense.menu_hr_expense_root", "expenses"],
    fleet: ["fleet.menu_root", "fleet"],
    maintenance: ["maintenance.menu_maintenance_title", "maintenance"],
    repairs: ["repair.menu_repair_order", "repairs", "repair"],
    website: ["website.menu_website", "website.menu_website_configuration", "website"],
    point_of_sale: ["point_of_sale.menu_point_root", "point of sale"],
    email_marketing: ["mass_mailing.mass_mailing_menu_root", "email marketing"],
    sms_marketing: ["sms.sms_menu_root", "mass_mailing_sms.mass_mailing_sms_menu_root", "sms marketing"],
    surveys: ["survey.menu_surveys", "surveys"],
    events: ["event.menu_events", "event.event_main_menu", "events"],
    elearning: ["website_slides.menu_website_slides", "website_slides.website_slides_menu_root", "elearning"],
    live_chat: ["im_livechat.menu_livechat_root", "live chat"],
    lunch: ["lunch.menu_lunch", "lunch"],
    link_tracker: ["link_tracker.menu_link_tracker", "link_tracker.link_tracker_menu", "link tracker"],
    dashboards: ["spreadsheet_dashboard.menu_root", "spreadsheet_dashboard.spreadsheet_dashboard_menu_root", "dashboards"],
    note: ["project_todo.menu_todo", "note.menu_note_notes", "to-do", "notes"],
    members: ["membership.menu_membership_management", "membership.menu_association", "members", "membership"],
    settings: ["base.menu_administration", "settings"],
    apps: ["base.menu_management", "apps"],
};
const ICON_LOOKUP = {};
for (const [file, keys] of Object.entries(ICONS)) {
    for (const key of keys) {
        ICON_LOOKUP[key] = file;
    }
}

// Keyword fallback for custom / third-party apps (matched on the app name)
const KEYWORDS = [
    [/discuss|message|inbox/, "discuss"], [/contact|partner|customer|vendor/, "contacts"],
    [/calendar|schedule|appointment/, "calendar"], [/crm|lead|pipeline|opportunit/, "crm"],
    [/sale|quotation|order/, "sales"], [/invoic|account|billing|finance|payment/, "invoicing"],
    [/purchase|procure|rfq/, "purchase"], [/inventor|stock|warehouse|gate ?pass|logistic|delivery/, "inventory"],
    [/manufactur|mrp|production|factory/, "manufacturing"], [/project|task|kanban/, "project"],
    [/timesheet|time track/, "timesheets"], [/employee|hr\b|payroll|staff|people/, "employees"],
    [/recruit|hiring|job|applicant/, "recruitment"], [/time off|leave|holiday/, "time_off"],
    [/attendance|check.?in/, "attendances"], [/expense|claim/, "expenses"],
    [/fleet|vehicle|car\b/, "fleet"], [/maintenance|asset|equipment/, "maintenance"],
    [/repair|service|ticket|helpdesk|support/, "repairs"], [/website|web\b|ecommerce|shop|blog|portal/, "website"],
    [/point of sale|pos\b|retail|restaurant/, "point_of_sale"], [/mail|marketing|campaign|newsletter/, "email_marketing"],
    [/sms/, "sms_marketing"], [/survey|quiz|form|feedback/, "surveys"], [/event|ticket|conference/, "events"],
    [/learn|course|training|slide/, "elearning"], [/chat|support/, "live_chat"], [/lunch|food|canteen|meal/, "lunch"],
    [/link|url|tracker/, "link_tracker"], [/dashboard|report|analytic|kpi|bi\b|power ?bi/, "dashboards"],
    [/note|to-?do|memo/, "note"], [/member|subscription/, "members"], [/setting|config|admin/, "settings"],
    [/app/, "apps"],
];
// Same app name -> same colour (used for the initials tile)
const TILE_COLORS = [
    ["#6366f1", "#4338ca"], ["#0ea5e9", "#0369a1"], ["#14b8a6", "#0f766e"], ["#22c55e", "#15803d"],
    ["#f59e0b", "#b45309"], ["#f97316", "#c2410c"], ["#ef4444", "#b91c1c"], ["#ec4899", "#be185d"],
    ["#a855f7", "#7e22ce"], ["#8b5cf6", "#5b21b6"], ["#64748b", "#334155"], ["#06b6d4", "#0e7490"],
];
// Set to true to show an app's own icon (from its module) instead of the initials tile
const USE_APP_OWN_ICON = false;

patch(NavBar.prototype, {
    setup() {
        super.setup(...arguments);
        this.cbSidebar = proxy({
            collapsed: browser.localStorage.getItem(STORAGE_KEY) === "1",
            mobileOpen: false,
            search: "",
        });
        this.cbSheet = proxy({ open: false, title: "", items: [] });
        this._cbOnResize = () => {
            if (browser.innerWidth >= MOBILE_BREAKPOINT && this.cbSidebar.mobileOpen) {
                this.cbSidebar.mobileOpen = false;
            }
            this._cbApplyLayout();
        };
        onMounted(() => {
            browser.addEventListener("resize", this._cbOnResize);
            this._cbApplyLayout();
        });
        onWillUnmount(() => {
            browser.removeEventListener("resize", this._cbOnResize);
            document.body.classList.remove("cb-sidebar-collapsed", "cb-sidebar-mobile-open");
        });
    },

    _cbApplyLayout() {
        const cl = document.body.classList;
        cl.toggle("cb-sidebar-collapsed", this.cbSidebar.collapsed);
        cl.toggle("cb-sidebar-mobile-open", this.cbSidebar.mobileOpen);
        // Single source of truth for the content offset (see base.scss)
        document.documentElement.style.setProperty(
            "--cb-sidebar-offset",
            this.cbSidebar.collapsed ? "108px" : "264px"
        );
    },

    get cbIsMobile() {
        return browser.innerWidth < MOBILE_BREAKPOINT;
    },

    toggleCodeSidebar() {
        if (this.cbIsMobile) {
            this.cbSidebar.mobileOpen = !this.cbSidebar.mobileOpen;
        } else {
            this.cbSidebar.collapsed = !this.cbSidebar.collapsed;
            browser.localStorage.setItem(STORAGE_KEY, this.cbSidebar.collapsed ? "1" : "0");
        }
        this._cbApplyLayout();
    },

    closeCodeSidebar() {
        this.cbSidebar.mobileOpen = false;
        this._cbApplyLayout();
    },

    get cbCompany() {
        const { id, name } = user.activeCompany;
        return { name, logo: `/web/image?model=res.company&id=${id}&field=logo` };
    },

    /** The "Apps" app is pinned at the bottom of the sidebar (admins only). */
    get cbAppsMenu() {
        return this.menuService.getApps().find((app) => app.xmlid === "base.menu_management");
    },

    async onCodeLogout() {
        browser.navigator.serviceWorker?.controller?.postMessage("user_logout");
        const url = await post("/web/session/logout", { csrf_token: odoo.csrf_token }, "url");
        redirect(url);
    },

    get codeApps() {
        const term = (this.cbSidebar.search || "").trim().toLowerCase();
        const apps = this.menuService.getApps().filter((app) => app.xmlid !== "base.menu_management");
        return term ? apps.filter((app) => (app.name || "").toLowerCase().includes(term)) : apps;
    },

    _cbFlatten(items, depth = 0, out = []) {
        for (const item of items || []) {
            const kids = item.childrenTree || [];
            out.push({ id: item.id, name: item.name, depth, group: kids.length > 0, menu: item });
            if (kids.length) {
                this._cbFlatten(kids, depth + 1, out);
            }
        }
        return out;
    },

    /** Current app's menu flattened (tablet drawer). */
    get codeSections() {
        return this._cbFlatten(this.currentAppSections || []);
    },

    /** Top-level sections of the current app, shown as chips on phones. */
    get codeChips() {
        return (this.currentAppSections || []).map((menu) => ({
            id: menu.id,
            name: menu.name,
            group: (menu.childrenTree || []).length > 0,
            menu,
        }));
    },

    onCodeChipClick(chip, ev) {
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1) {
            return;
        }
        ev.preventDefault();
        if (chip.group) {
            this.cbSheet.title = chip.name;
            this.cbSheet.items = this._cbFlatten(chip.menu.childrenTree);
            this.cbSheet.open = true;
        } else {
            this.menuService.selectMenu(chip.menu);
        }
    },

    onCodeSheetItemClick(item, ev) {
        ev.preventDefault();
        this.menuService.selectMenu(item.menu);
        this.closeCodeSheet();
    },

    closeCodeSheet() {
        this.cbSheet.open = false;
    },

    onCodeTouchStart(ev) {
        this._cbTouchX = ev.touches[0].clientX;
    },

    onCodeTouchEnd(ev) {
        const dx = ev.changedTouches[0].clientX - (this._cbTouchX || 0);
        if (dx < -60) {
            this.closeCodeSidebar(); // swipe left closes the drawer
        }
    },

    /** Themed icon file for an app (xmlid, then name, then keywords), or "" if none. */
    getCodeAppIcon(app) {
        const name = (app.name || "").trim().toLowerCase();
        let file = ICON_LOOKUP[app.xmlid] || ICON_LOOKUP[name];
        if (!file) {
            const hit = KEYWORDS.find(([re]) => re.test(name));
            file = hit && hit[1];
        }
        if (file) {
            return `${ICON_PATH}${file}.png`;
        }
        if (USE_APP_OWN_ICON && app.webIconData) {
            const data = app.webIconData;
            return /^(data:|\/)/.test(data) ? data : `data:image/png;base64,${data}`;
        }
        return "";
    },

    /** Initials tile for apps without a themed icon: letters + stable colour. */
    getCodeAppInitials(app) {
        const words = (app.name || "?").trim().split(/\s+/);
        const text = words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2);
        return text.toUpperCase();
    },

    getCodeAppTileStyle(app) {
        let hash = 0;
        for (const ch of app.name || "") {
            hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
        }
        const [c1, c2] = TILE_COLORS[hash % TILE_COLORS.length];
        return `background: linear-gradient(135deg, ${c1}, ${c2});`;
    },

    /** Small ripple where the menu entry was clicked (purely visual). */
    _cbRipple(ev) {
        try {
            const link = ev.currentTarget;
            const layer = link && link.querySelector(".cb-ripple-layer");
            if (!layer) {
                return;
            }
            const rect = link.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            const keyboard = !ev.clientX && !ev.clientY;
            const x = keyboard ? rect.width / 2 : ev.clientX - rect.left;
            const y = keyboard ? rect.height / 2 : ev.clientY - rect.top;
            const dot = document.createElement("span");
            dot.className = "cb-ripple";
            dot.style.width = dot.style.height = `${size}px`;
            dot.style.left = `${x - size / 2}px`;
            dot.style.top = `${y - size / 2}px`;
            layer.appendChild(dot);
            browser.setTimeout(() => dot.remove(), 650);
        } catch (e) {
            // animation is optional
        }
    },

    onCodeAppClick(app, ev) {
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1) {
            return; // let the browser open it in a new tab
        }
        this._cbRipple(ev);
        ev.preventDefault();
        this.menuService.selectMenu(app);
        this.closeCodeSidebar();
    },
});
