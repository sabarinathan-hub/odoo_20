import { getColors } from "@web/core/colors/colors";

// Chart palette (graph / pivot / dashboards) matching the theme.
const palette = [
    "#4f46e5", "#06b6d4", "#f59e0b", "#10b981", "#ec4899", "#8b5cf6",
    "#ef4444", "#14b8a6", "#f97316", "#3b82f6", "#84cc16", "#d946ef",
    "#64748b", "#eab308", "#0ea5e9", "#22c55e", "#f43f5e", "#a855f7",
    "#0d9488", "#c2410c",
];
for (const scheme of ["bright", "dark"]) {
    for (const size of ["sm", "md", "lg", "xl"]) {
        const colors = getColors(scheme, size);
        colors.splice(0, colors.length, ...palette);
    }
}
