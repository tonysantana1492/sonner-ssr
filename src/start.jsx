import { Component } from "react";
import { hydrateRoot } from "react-dom/client";

class Page extends Component {
  componentDidMount() {
    document.documentElement.classList.remove("wait");
  }
  render() {
    return this.props.children;
  }
}

export const start = (view) => hydrateRoot(document.getElementById("app"), <Page>{view}</Page>);
