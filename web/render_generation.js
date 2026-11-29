// Numbers each render a view starts, so a slow render that a newer one or a navigation overtook does not paint.

export class RenderGeneration {
  constructor() {
    this._latest = 0;
  }

  next() {
    this._latest += 1;
    return this._latest;
  }

  isLatest(generation) {
    return generation === this._latest;
  }
}
