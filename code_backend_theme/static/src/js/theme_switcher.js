import { Component, onMounted, onWillUnmount, proxy } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { browser } from "@web/core/browser/browser";
import { Dropdown } from "@web/core/dropdown/dropdown";

const MODE_KEY = "code_backend_theme.mode"; // light | dark | auto
const ACCENT_KEY = "code_backend_theme.accent";

export const ACCENTS = [
    { id: "indigo", color: "#4f46e5", label: "Indigo" },
    { id: "blue", color: "#2563eb", label: "Blue" },
    { id: "teal", color: "#0d9488", label: "Teal" },
    { id: "green", color: "#16a34a", label: "Green" },
    { id: "rose", color: "#e11d48", label: "Rose" },
    { id: "orange", color: "#ea580c", label: "Orange" },
    { id: "purple", color: "#9333ea", label: "Purple" },
];
const ACCENT_IDS = ACCENTS.map((a) => a.id);
const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

function read(key, fallback) {
    try {
        return browser.localStorage.getItem(key) || fallback;
    } catch (e) {
        return fallback;
    }
}
function write(key, value) {
    try {
        browser.localStorage.setItem(key, value);
    } catch (e) {
        // private mode: the choice just won't persist
    }
}

/** Put the theme on <html>; the stylesheets (dark.scss / themes.scss) do the rest. */
export function applyTheme(mode, accent) {
    const dark = mode === "dark" || (mode === "auto" && darkQuery && darkQuery.matches);
    const root = document.documentElement;
    root.dataset.cbTheme = dark ? "dark" : "light";
    root.dataset.cbAccent = accent;
}

function initialMode() {
    const mode = read(MODE_KEY, "light");
    return ["light", "dark", "auto"].includes(mode) ? mode : "light";
}
function initialAccent() {
    const accent = read(ACCENT_KEY, "indigo");
    return ACCENT_IDS.includes(accent) ? accent : "indigo";
}

// apply as early as possible (before the webclient renders) to avoid a flash
applyTheme(initialMode(), initialAccent());

export class ThemeSwitcher extends Component {
    static template = "code_backend_theme.ThemeSwitcher";
    static components = { Dropdown };

    setup() {
        this.accents = ACCENTS;
        this.state = proxy({ mode: initialMode(), accent: initialAccent() });
        this._onSystemChange = () => {
            if (this.state.mode === "auto") {
                applyTheme(this.state.mode, this.state.accent);
            }
        };
        onMounted(() => {
            if (darkQuery && darkQuery.addEventListener) {
                darkQuery.addEventListener("change", this._onSystemChange);
            }
        });
        onWillUnmount(() => {
            if (darkQuery && darkQuery.removeEventListener) {
                darkQuery.removeEventListener("change", this._onSystemChange);
            }
        });
    }

    setMode(mode) {
        this.state.mode = mode;
        write(MODE_KEY, mode);
        applyTheme(mode, this.state.accent);
    }

    setAccent(accent) {
        this.state.accent = accent;
        write(ACCENT_KEY, accent);
        applyTheme(this.state.mode, accent);
    }
}

registry.category("systray").add(
    "code_backend_theme.ThemeSwitcher",
    { Component: ThemeSwitcher },
    { sequence: 15 }
);
