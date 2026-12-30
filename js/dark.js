// Some browsers repaint light pages for the dark, which turns marshmallows black and hides words. The page asks them not to;
// this tells whether one did it anyway: a box told to be plain light comes back dark.
export function repainted() {
  const e = document.createElement('i'); e.style.cssText = 'position:absolute;width:1px;height:1px;background-color:canvas;color-scheme:only light'; document.body.append(e);
  const [r = 255] = (getComputedStyle(e).backgroundColor.match(/\d+/g) || []).map(Number); e.remove(); return r < 200;
}
