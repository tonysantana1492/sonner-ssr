import { createRoot } from "react-dom/client";
import { Share } from "./Share.jsx";

const root = createRoot(document.getElementById("app"));
globalThis.show = (card) => root.render(<Share key={card[0]} card={card} />);
