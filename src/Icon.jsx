import { asset } from "./asset.js";
import { Component } from "react";

export class Icon extends Component {
  renderVals() {
    const kind = this.props.kind ?? "message";
    return { is: { [kind]: true }, shadow: this.props.flat ? "none" : "drop-shadow(0 1px 1.5px rgba(10,16,28,0.16))" };
  }
  render() {
    const v = this.renderVals();
    return (
      <div style={{ width: "100%", height: "100%", aspectRatio: "1", filter: `${v.shadow}` }}>
        {v.is.message ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="im" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#5cc2ff" />
                  <stop offset="1" stopColor="#0a66ee" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#im)" />
              <path
                d="M32 15.5c-11 0-19.5 6.9-19.5 15.8 0 5.3 3 9.9 7.7 12.7-.3 2.3-1.4 4.3-3 5.8-.5.5-.1 1.3.6 1.2 3.700-.4 6.900-1.800 9.200-4 1.600.300 3.300.400 5 .400 11 0 19.500-7.100 19.500-16S43 15.500 32 15.500Z"
                fill="#ffffff"
              />
            </svg>
          </>
        ) : null}
        {v.is.group ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="ig" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#57e08a" />
                  <stop offset="1" stopColor="#0c9f58" />
                </linearGradient>
                <linearGradient id="ig2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="1" stopColor="#d9f7e4" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#ig)" />
              <path
                d="M41.500 26.500h3c5 0 9 3.600 9 8.200 0 2.700-1.300 5-3.400 6.500.1 1.500.700 2.800 1.600 3.900.4.500 0 1.100-.6 1-2.400-.3-4.400-1.200-5.900-2.700-.300 0-.500 0-.700 0h-5.500c-3.800 0-7-2-8.300-4.900 6.300-.9 10.800-5.700 10.800-11.900Z"
                fill="#ffffff"
                fillOpacity="0.62"
              />
              <path
                d="M24.500 14.500c-8.300 0-14.700 5.300-14.700 12.100 0 4 2.300 7.500 5.800 9.700-.2 1.800-1 3.300-2.200 4.500-.4.400-.1 1.100.5 1 2.800-.3 5.200-1.400 7-3.100 1.200.2 2.400.300 3.600.300 8.300 0 14.700-5.500 14.700-12.400S32.800 14.500 24.500 14.500Z"
                fill="url(#ig2)"
              />
            </svg>
          </>
        ) : null}
        {v.is.channel ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="ic" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#2fc4b2" />
                  <stop offset="1" stopColor="#0a7f86" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#ic)" />
              <path
                d="M27.600 16 23.800 48M40.200 16 36.400 48M17.400 25.800H48.400M15.600 38.200H46.600"
                fill="none"
                stroke="#ffffff"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
          </>
        ) : null}
        {v.is.pay ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="ip" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#3d4654" />
                  <stop offset="1" stopColor="#11151c" />
                </linearGradient>
                <linearGradient id="ip2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffe2a8" />
                  <stop offset="1" stopColor="#f0a93c" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#ip)" />
              <rect x="12" y="25.500" width="40" height="25" rx="5" fill="#7fd1b9" />
              <rect x="12" y="19.500" width="40" height="26" rx="5" fill="#ffffff" />
              <rect x="12" y="25" width="40" height="5.600" fill="#1c222b" />
              <rect x="17" y="35.500" width="9" height="5.800" rx="1.800" fill="url(#ip2)" />
              <path d="M41 38.400h6" stroke="#b4bbc6" strokeWidth="2.600" strokeLinecap="round" />
            </svg>
          </>
        ) : null}
        {v.is.file ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="if" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="1" stopColor="#e9edf3" />
                </linearGradient>
                <linearGradient id="if1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#49a8f5" />
                  <stop offset="1" stopColor="#1f78dd" />
                </linearGradient>
                <linearGradient id="if2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#8fd0ff" />
                  <stop offset="1" stopColor="#3f9ef2" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#if)" />
              <path
                d="M11.500 21c0-2.200 1.800-4 4-4h9.200c1.100 0 2.100.4 2.800 1.200l2.300 2.300h18.700c2.200 0 4 1.800 4 4V44c0 2.200-1.800 4-4 4h-33c-2.200 0-4-1.800-4-4Z"
                fill="url(#if1)"
              />
              <path
                d="M11.500 29.500c0-2.200 1.800-4 4-4h33c2.200 0 4 1.800 4 4V44c0 2.200-1.800 4-4 4h-33c-2.200 0-4-1.800-4-4Z"
                fill="url(#if2)"
              />
              <path
                d="M32 43V32.200M27.300 36.500 32 31.800l4.700 4.700"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z"
                fill="none"
                stroke="#0b1420"
                strokeOpacity="0.1"
              />
            </svg>
          </>
        ) : null}
        {v.is.deploy ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="id" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffb554" />
                  <stop offset="1" stopColor="#f0512a" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#id)" />
              <g transform="translate(13.600 13.600) scale(1.540)">
                <path
                  d="M9.19 6.35c-2.04 2.29-3.44 5.58-3.57 5.89L2 10.69l4.05-4.05c.47-.47 1.15-.68 1.81-.55l1.33.26zM11.17 17s3.74-1.55 5.89-3.7c5.4-5.4 4.5-9.62 4.21-10.57-.95-.3-5.17-1.19-10.57 4.21C8.55 9.09 7 12.83 7 12.83L11.17 17zm6.48-2.19c-2.29 2.04-5.58 3.44-5.89 3.57L13.31 22l4.05-4.05c.47-.47.68-1.15.55-1.81l-.26-1.33zM9 18c0 .83-.34 1.58-.88 2.12C6.94 21.3 2 22 2 22s.7-4.94 1.88-6.12C4.42 15.34 5.17 15 6 15c1.66 0 3 1.34 3 3zm4-9c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2-2-.9-2-2z"
                  fill="#ffffff"
                />
              </g>
            </svg>
          </>
        ) : null}
        {v.is.calendar ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="ik" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="1" stopColor="#f1f2f4" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#ik)" />
              <path d="M32 0C52 0 62 8 63.800 20H.2C2 8 12 0 32 0Z" fill="#ea4335" />
              <path
                transform="translate(-5 0)"
                d="M21.700 47.800v-2.500l6.500-6.300c1.900-1.900 2.700-3 2.700-4.400 0-1.700-1.300-2.900-3.200-2.900-2 0-3.300 1.200-3.400 3.200h-3.300c.1-3.600 2.800-6 6.800-6 3.900 0 6.500 2.200 6.500 5.500 0 2.200-1 3.900-3.900 6.600l-3.800 3.700v.100h7.900v3H21.700ZM37 47.800v-2.500l6.500-6.300c1.900-1.900 2.700-3 2.700-4.400 0-1.700-1.300-2.900-3.200-2.900-2 0-3.300 1.200-3.400 3.200h-3.300c.1-3.600 2.800-6 6.800-6 3.900 0 6.500 2.200 6.500 5.500 0 2.200-1 3.900-3.900 6.600l-3.800 3.700v.100h7.900v3H37Z"
                fill="#20242b"
              />
              <path
                d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z"
                fill="none"
                stroke="#0b1420"
                strokeOpacity="0.1"
              />
            </svg>
          </>
        ) : null}
        {v.is.call ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="il" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#67e382" />
                  <stop offset="1" stopColor="#17ad43" />
                </linearGradient>
              </defs>
              <path d="M32 0C54 0 64 10 64 32S54 64 32 64 0 54 0 32 10 0 32 0Z" fill="url(#il)" />
              <g transform="translate(12.500 12.500) scale(1.620)">
                <path
                  d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56-.35-.12-.74-.03-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z"
                  fill="#ffffff"
                />
              </g>
            </svg>
          </>
        ) : null}
        {v.is.ok ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="s1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#35c46b" />
                  <stop offset="1" stopColor="#149548" />
                </linearGradient>
              </defs>
              <circle cx="32" cy="32" r="31" fill="url(#s1)" />
              <path
                d="M19.500 33l9 9 17.500-19"
                fill="none"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </>
        ) : null}
        {v.is.stop ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="s2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#f2685f" />
                  <stop offset="1" stopColor="#d5362d" />
                </linearGradient>
              </defs>
              <circle cx="32" cy="32" r="31" fill="url(#s2)" />
              <path
                d="M22 22l20 20M42 22 22 42"
                fill="none"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </>
        ) : null}
        {v.is.warn ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="s3" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#fbb13c" />
                  <stop offset="1" stopColor="#ea8204" />
                </linearGradient>
              </defs>
              <circle cx="32" cy="32" r="31" fill="url(#s3)" />
              <path
                d="M32 17.500v17M32 45.500h.01"
                fill="none"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </>
        ) : null}
        {v.is.info ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
            >
              <defs>
                <linearGradient id="s4" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#4ea2ff" />
                  <stop offset="1" stopColor="#1268e6" />
                </linearGradient>
              </defs>
              <circle cx="32" cy="32" r="31" fill="url(#s4)" />
              <path
                d="M32 30v16M32 18.500h.01"
                fill="none"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </>
        ) : null}
        {v.is.maya ? (
          <>
            <img
              src={asset("/img/maya.webp")}
              alt=""
              style={{ display: "block", width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
            />
          </>
        ) : null}
        {v.is.daniel ? (
          <>
            <img
              src={asset("/img/daniel.webp")}
              alt=""
              style={{ display: "block", width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
            />
          </>
        ) : null}
        {v.is.leo ? (
          <>
            <img
              src={asset("/img/leo.webp")}
              alt=""
              style={{ display: "block", width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
            />
          </>
        ) : null}
      </div>
    );
  }
}
