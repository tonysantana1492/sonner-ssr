import { Component } from "react";
import { hydrateRoot } from "react-dom/client";
import { keepFocus } from "./focus.js";
import { ownScroll } from "./scroll.js";

class Page extends Component {
  componentDidMount() {
    document.documentElement.classList.remove("wait");
    ownScroll();
    keepFocus();
  }
  render() {
    return this.props.children;
  }
}

export const start = (view) => hydrateRoot(document.getElementById("app"), <Page>{view}</Page>);
