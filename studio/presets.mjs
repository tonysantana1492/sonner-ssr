"use client";
import {Quick} from "./quick.mjs";
// Optional, copyable presentation recipes for Sonner SSR 2.5.1.
// Delivery stays in sonner-ssr; quick actions are local, never executable server data.
import { createElement as h, Fragment, useRef } from "react";
import { toast } from "./sonner.js";
import { sonnerAdapter } from "./sonner.js";
import { glow } from "./glow.js";

export const presets = ["native", "glass", "progress", "solid", "minimal", "pressjet", "spotlight", "interactive", "outline", "compact", "monochrome"];
export const statusTypes = ["success", "info", "warning", "error"];
import { shapes, designStyle } from './primitives.mjs';
export { designStyle } from './primitives.mjs';
export function statusIcon(type) {
  const [d, fill, width] = shapes[type] ?? shapes.info;
  return h("svg", { viewBox:"0 0 24 24", "aria-hidden":true, "data-status-icon":type },
    h("path", {d, fill, stroke:width ? "currentColor" : "none", strokeWidth:width, strokeLinecap:"round",strokeLinejoin:"round"}));
}
export const interactiveActions = {
  layout: "expandable", sticky:true, gestures:true,
  actions: [
    {type:"custom", icon:"link", label:"Open details", value:"open"},
    {type:"dismiss", label:"Dismiss", value:"dismiss"}
  ]
};
// Plain, long notices can disclose the full text without adding an action row.
export function disclosure(variant, event) {
  if (variant === "interactive") return interactiveActions;
  if (variant !== "native" && (event.title?.length > 32 || event.description?.length > 38))
    return { layout:"expandable", gestures:true, actions:[], progress:variant==="progress" };
}
// Runs once, when the card mounts.
const Light = ({type, accent}) => h("span", {hidden:true, ref:useRef(el => {
  const card = el?.closest("[data-sonner-toast]");
  if (card) glow(card, type, accent);
}).current});
export function createPresetAdapter(variant = "glass", {onAction, design = {}, simulate} = {}) {
  if (!presets.includes(variant) || variant === "native" && !design.quick && !Object.keys(designStyle(design)).length && !design.noIcon && !design.still && !design.glow) return sonnerAdapter();
  return event => {
    const quick=design.quick && design.quick.id && event.metadata?.studio===design.quick.id ? design.quick : null;
    const actions=quick || disclosure(variant, event);
    const content =
      actions ? h(Quick,{key:event.id+":"+event.issuedAt,instance:event.id+":"+event.issuedAt,event,quick:actions,
        simulate:quick?simulate:(action)=>onAction?.(action.value,event),
        close:()=>toast.dismiss(event.id)}) :
      variant === "progress" ? h(Fragment,null,event.title,h("span",{className:"toast-fill","aria-hidden":true})) : event.title;
    toast[event.type](
      design.glow && !design.still ? h(Fragment,null,content,h(Light,{type:event.type,accent:design.accent})) : content,
      {id:event.id, replace:true, ...(event.toasterId && {toasterId:event.toasterId}),
        description:actions ? undefined : event.description,
        duration:actions ? Infinity : event.duration,
        className:"demo-toast demo-toast--"+variant+(design.noIcon?" studio-no-icon":"")+(design.still?" studio-still":design.glow?" studio-glow":""),
        icon:design.noIcon ? null : statusIcon(event.type), style:{...designStyle(design),"--demo-duration": (event.duration ?? 4000)+"ms"},
        richColors:false}
    );
  };
}
export function viewport(d) {
  return {
    className:"ssr-studio",position:d.position, theme:d.theme, closeButtonPosition:"right",closeButton:true,
    richColors:false, icons:Object.fromEntries(statusTypes.map(type=>[type,statusIcon(type)])),
    expand:false,visibleToasts:d.limit || 3,gap:6,offset:22,mobileOffset:14,
    ...(d.mobile && {mobile:{position:d.mobile}}),
  };
}
