import { Docs } from "./Docs.jsx";
import { start } from "./start.jsx";

start(<Docs page={Number(document.documentElement.dataset.page)} />);
