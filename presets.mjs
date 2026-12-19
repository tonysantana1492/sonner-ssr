"use client";
// Optional, copyable presentation recipes for Sonner SSR 2.0.0.
// Delivery stays in sonner-ssr; quick actions are local, never executable server data.
import { createElement as h, Fragment } from "react";
import { toast } from "sonner";
import { sonnerAdapter } from "sonner-ssr/sonner";

export const presets = ["native", "glass", "progress", "solid", "minimal", "pressjet", "spotlight", "interactive"];
export const statusTypes = ["success", "info", "warning", "error"];
const shapes = {
  success: ["M5 12.6 9.6 17 19 7.4", "none", 2.9],
  info: ["M12 3.8a2.15 2.15 0 1 1 0 4.3 2.15 2.15 0 0 1 0-4.3Zm-1.5 6.2h3v8h1.8v2H8.7v-2h1.8z", "currentColor", 0],
  warning: ["M12 3.4a2.25 2.25 0 0 1 2.24 2.47l-.8 7.7a1.45 1.45 0 0 1-2.88 0l-.8-7.7A2.25 2.25 0 0 1 12 3.4Zm0 13.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z", "currentColor", 0],
  error: ["M6.7 6.7 17.3 17.3M17.3 6.7 6.7 17.3", "none", 2.9],
};
export function statusIcon(type) {
  const [d, fill, width] = shapes[type] ?? shapes.info;
  return h("svg", { viewBox:"0 0 24 24", "aria-hidden":true, "data-status-icon":type },
    h("path", {d, fill, stroke:width ? "currentColor" : "none", strokeWidth:width, strokeLinecap:"round",strokeLinejoin:"round"}));
}
function InteractiveContent({event, onAction, expanded, onToggle}) {
  return h("div", {className:"preset-interactive-content"},
    h("div", {className:"preset-interactive-title"},
      h("span", null, event.title),
      h("button", {type:"button",className:"preset-expand", "aria-expanded":expanded,
        "aria-label": expanded ? "Collapse notification" : "Expand notification",
        onClick:onToggle},
      h("svg",{viewBox:"0 0 24 24","aria-hidden":true},h("path",{d:expanded?"m6 15 6-6 6 6":"m6 9 6 6 6-6",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"})))),
    event.description && h("p",{className:"preset-interactive-description"},event.description),
    expanded && h("div",{className:"preset-quick-actions"},
      h("button",{type:"button",onClick:()=>{onAction?.("open",event);toast.dismiss(event.id);}},"Open details"),
      h("button",{type:"button",onClick:()=>{onAction?.("dismiss",event);toast.dismiss(event.id);}},"Dismiss"))
  );
}
export function createPresetAdapter(variant = "glass", {onAction} = {}) {
  if (!presets.includes(variant) || variant === "native") return sonnerAdapter();
  return event => {
    const render = (expanded = false) => toast[event.type](
      variant === "interactive" ? h(InteractiveContent,{event,onAction,expanded,onToggle:()=>render(!expanded)}) :
      variant === "progress" ? h(Fragment,null,event.title,h("span",{className:"toast-fill","aria-hidden":true})) : event.title,
      {id:event.id, ...(event.toasterId && {toasterId:event.toasterId}),
        description:variant === "interactive" ? undefined : event.description,
        duration:variant === "interactive" ? Infinity : event.duration,
        className:"demo-toast demo-toast--"+variant,
        icon:statusIcon(event.type), style:{"--demo-duration": (event.duration ?? 4000)+"ms"},
        richColors:false}
    );
    render();
  };
}
