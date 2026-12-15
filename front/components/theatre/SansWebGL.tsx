"use client";

import { Component, type ReactNode } from "react";

/** Sans WebGL (navigateur ancien, carte graphique bloquée), la page reste utilisable sans la 3D. */
export class SansWebGL extends Component<{ children: ReactNode }, { panne: boolean }> {
  state = { panne: false };

  static getDerivedStateFromError() {
    return { panne: true };
  }

  render() {
    return this.state.panne ? null : this.props.children;
  }
}
