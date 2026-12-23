/* One site, one scroll (23 Dec 2026).
   The list of pages and the header of the site live here, once. The home page reads the list from here; every simulator page puts the
   same header on top with <script src=".../assets/js/site.js" data-page="whole"></script> as the first thing in the body.
   No simulator is embedded in another page any more: a tab of the site opens the page itself, so there is one scroll bar only.
   A new simulator: add one entry to GROUPS and one to PAGES. */
(function () {
  "use strict";
  const me = document.currentScript, ROOT = new URL("../../", me.src).href;
  const GROUPS = [
    { g: "exhibition", label: "The Exhibition", tabs: [["exhibition", "The Exhibition", "the room, the path, the voices"]] },
    { g: "video", label: "Video", tabs: [["video", "Video"]] },
    { g: "sim", label: "Simulator", tabs: [["whole", "Whole process", "two tails make the circuit and the arm, one tail prints the head"], ["whole-unfold", "Whole process (correct unfolding)", "the newborn is drawn open, filled, and slides out by itself: computed"], ["population", "Population", "hundreds of bodies with one or two tails"], ["simulator", "Printing console", "signal, G-code, print, birth"], ["film", "Film Studies", "Lineage in colour and light"], ["electronics", "Chips", "laser fabrication, modular assembly and a sensing film"], ["transparent", "Original form", "white tail, clear head, clear arm, one air driven head"], ["doublewall", "Quilted version", "every head a quilted double membrane"], ["tailcopy", "Tail copy", "the parent prints a new tail"], ["simplever", "Simple version", "two printed parts, a fixed arm"], ["breath", "Breath version", "no arm, one pump: the newborn is pushed out and blown up while joined"], ["complex", "Complex machine", "a steel body whose skin works"], ["whole-eco62", "Whole process, ECO62", "the whole process with six axis arms, a first try"], ["eco62", "ECO62 version", "a separate design"], ["inheritance", "Inheritance", "print, distill, learn"], ["grow", "Grow", "three ways to fill the folds"], ["physics", "Physics", "birth and printing, simulated"], ["eating", "Eating parts", "robots eat electronic parts and reproduce tails"], ["society", "Society", "tailed ones talk and bear generations"]] },
    { g: "think", label: "Think", tabs: [["ideas", "Ideas", "questions the work raises"], ["culture", "Culture", "stories, screens and art"], ["machines", "Machines", "what birth has meant for machines"], ["nature", "Nature", "how other species give birth"], ["academia", "Academia Research", "labs, works and PhD paths"], ["birth-in-water", "Birth in Water", "the film and its research"]] },
    { g: "make", label: "Make", tabs: [["prototypes", "Early versions", "versions one to three"], ["build", "Build", "every part, with sources"], ["process", "Process", "how the work changed"]] },
    { g: "talk", label: "Talk", tabs: [["conversations", "Conversations", "one to one"], ["voices", "Voices", "open to everyone"]] },
    { g: "evolution", label: "Evolution", tabs: [["evolution", "Evolution", "robots, read along reproduction"]] },
    { g: "fiction", label: "Fiction", tabs: [["fiction", "Fiction", "the world, read as a novel"], ["machine-fiction", "Machines in fiction", "nine readings on machines and their offspring"]] },
    { g: "artistic", label: "Artistic Version", tabs: [["artistic", "Artistic Version"]] },
    { g: "archive", label: "Archive", tabs: [["lineage", "Lineage"], ["a-console-1223", "Printing console, 23 Dec"], ["a-chips3-1223", "Chips v3, 23 Dec"], ["a-simple-1223", "Simple version, 23 Dec"], ["a-breath-1223", "Breath version, 23 Dec"], ["a-complex-1223", "Complex machine c1, 23 Dec"]] },
  ];
  /* tabs that are pages of their own */
  const PAGES = {
    whole: "simulator/whole/", "whole-unfold": "simulator/whole-unfold/", population: "simulator/population/", simulator: "simulator/", film: "simulator/lineage/?v=film", electronics: "electronics/?v=3",
    transparent: "simulator/transparent/?v=t14", doublewall: "simulator/doublewall/?v=clean1", tailcopy: "simulator/tailcopy/?v=clean1", simplever: "simulator/simple/",
    breath: "simulator/breath/", complex: "simulator/complex/?v=c1", "whole-eco62": "simulator/whole-eco62/", eco62: "simulator/eco62/", inheritance: "inheritance/?v=fold1", grow: "grow/?v=g2",
    physics: "build/?view=physics", eating: "eating/", society: "society/", lineage: "simulator/lineage/?v=hybrid6",
    "a-console-1223": "archive/printing-console-2026-12-23/", "a-chips3-1223": "archive/chips-v3-2026-12-23/", "a-simple-1223": "archive/simple-2026-12-23/",
    "a-breath-1223": "archive/breath-2026-12-23/", "a-complex-1223": "archive/complex-c1-2026-12-23/",
  };
  const href = (id) => ROOT + (Object.hasOwn(PAGES, id) ? PAGES[id] : "#" + id);
  window.SITE = { ROOT, GROUPS, PAGES, href };

  let tab = me.dataset.page; if (!tab) return;
  if (tab === "lineage" && /[?&]v=film/.test(location.search)) tab = "film";      // one file, two pages
  if (tab === "build" && /[?&]view=physics/.test(location.search)) tab = "physics";
  const html = document.documentElement; html.classList.add("one"); if (tab === "eating" || tab === "society") html.classList.add("bnm-embed");      // their layout without inner scroll
  /* the wheel scrolls the page, also over a 3D picture; a pinch (or the wheel with Ctrl) zooms the picture */
  addEventListener("wheel", (e) => { if (!e.ctrlKey && e.target instanceof HTMLCanvasElement) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  if (window.top !== window.self) return;      // shown inside another page: no second header
  const grp = GROUPS.find((x) => x.tabs.some((t) => t[0] === tab)) || GROUPS[2];
  const a = (id, text, on, cls) => `<a href="${href(id)}"${on ? ' aria-current="page"' : ""}${cls ? ` class="${cls}"` : ""}>${text}</a>`;
  const h = document.createElement("header"); h.className = "site";
  h.innerHTML = `<div class="r0"><a class="sb" href="${ROOT}">Born, Not Made</a><nav class="r1" aria-label="Sections">${GROUPS.filter((x) => x.g !== "archive").map((x) => a(x.tabs[0][0], x.label, x === grp, ["evolution", "fiction", "artistic"].includes(x.g) ? "fic" : "")).join("")}</nav></div>`
    + (grp.tabs.length > 1 ? `<nav class="r2" aria-label="Pages in this section">${grp.tabs.map((t) => a(t[0], t[1], t[0] === tab)).join("")}</nav>` : "");
  document.body.prepend(h);
  const size = () => html.style.setProperty("--sh", h.offsetHeight + "px"); size(); new ResizeObserver(size).observe(h);
  for (const n of h.querySelectorAll("nav")) { const c = n.querySelector('[aria-current="page"]'); if (c && c.offsetLeft + c.offsetWidth > n.clientWidth + n.offsetLeft) n.scrollLeft = Math.max(0, c.offsetLeft - n.clientWidth / 2 + c.offsetWidth / 2); }
})();
