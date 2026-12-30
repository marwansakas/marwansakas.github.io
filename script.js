(() => {
  "use strict";

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  root.classList.add("js");

  const themeToggle = document.querySelector(".theme-toggle");
  const themeIcon = themeToggle.querySelector(".theme-icon");
  const themeLabel = themeToggle.querySelector(".theme-label");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const applyTheme = (theme) => {
    const dark = theme === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    themeToggle.setAttribute("aria-pressed", String(dark));
    themeIcon.textContent = dark ? "☀" : "☾";
    themeLabel.textContent = dark ? "Light" : "Dark";
    themeColor.content = getComputedStyle(root).getPropertyValue("--paper").trim();
    document.dispatchEvent(new Event("portfolio-theme-change"));
  };

  applyTheme(root.dataset.theme);
  themeToggle.hidden = false;
  themeToggle.addEventListener("click", () => {
    const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      localStorage.setItem("portfolio-theme", nextTheme);
    } catch (error) {
      // Switching themes remains available without persistent storage.
    }
  });
  window.addEventListener("storage", (event) => {
    if (event.key === "portfolio-theme") applyTheme(event.newValue);
  });

  const menu = document.querySelector(".menu-toggle");
  const navLinks = document.querySelector(".nav-links");
  const setMenuOpen = (open) => {
    menu.setAttribute("aria-expanded", String(open));
    navLinks.classList.toggle("open", open);
  };

  menu.addEventListener("click", () => {
    setMenuOpen(menu.getAttribute("aria-expanded") !== "true");
  });
  navLinks
    .querySelectorAll("a")
    .forEach((link) =>
      link.addEventListener("click", () => setMenuOpen(false)),
    );
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      menu.getAttribute("aria-expanded") === "true"
    ) {
      setMenuOpen(false);
      menu.focus();
    }
  });
  matchMedia("(min-width: 761px)").addEventListener("change", (event) => {
    if (event.matches) setMenuOpen(false);
  });

  const animateCount = (element) => {
    if (reducedMotion.matches) return;
    const value = Number(element.dataset.count);
    const suffix = element.dataset.suffix || "";
    const start = performance.now();
    const duration = 1000;
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      element.textContent = Math.round(value * eased) + suffix;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reducedMotion.matches) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("visible");
          entry.target.querySelectorAll("[data-count]").forEach(animateCount);
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -45px", threshold: 0.075 },
    );
    reveals.forEach((element) => revealObserver.observe(element));
    // Keyboard navigation can focus a control before its reveal enters the viewport.
    document.addEventListener("focusin", (event) => {
      const section = event.target.closest(".reveal");
      if (section) section.classList.add("visible");
    });
  } else {
    reveals.forEach((element) => element.classList.add("visible"));
  }

  const progressBar = document.querySelector(".reading-progress");
  const timeline = document.querySelector(".timeline");
  const navItems = Array.from(navLinks.querySelectorAll('a[href^="#"]'));
  const navSections = navItems.map((link) =>
    document.querySelector(link.getAttribute("href")),
  );
  let scrollPending = false;
  const updateScroll = () => {
    scrollPending = false;
    const maxScroll = Math.max(1, root.scrollHeight - innerHeight);
    progressBar.style.width = `${Math.min(100, (100 * scrollY) / maxScroll)}%`;
    const timelineBounds = timeline.getBoundingClientRect();
    const timelineProgress = Math.max(
      0,
      Math.min(
        1,
        (innerHeight * 0.65 - timelineBounds.top) / timelineBounds.height,
      ),
    );
    timeline.style.setProperty("--timeline-fill", `${timelineProgress * 100}%`);

    let activeIndex = -1;
    navSections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= innerHeight * 0.38)
        activeIndex = index;
    });
    if (scrollY + innerHeight >= root.scrollHeight - 10)
      activeIndex = navSections.length - 1;
    navItems.forEach((link, index) => {
      link.classList.toggle("active", index === activeIndex);
      if (index === activeIndex) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };
  const scheduleScroll = () => {
    if (scrollPending) return;
    scrollPending = true;
    requestAnimationFrame(updateScroll);
  };
  addEventListener("scroll", scheduleScroll, { passive: true });
  addEventListener("resize", scheduleScroll);
  updateScroll();

  const filters = document.querySelectorAll(".filter");
  const rows = Array.from(document.querySelectorAll(".archive-row"));
  const filterStatus = document.querySelector("#filter-status");
  filters.forEach((button) =>
    button.addEventListener("click", () => {
      const category = button.dataset.filter;
      filters.forEach((filter) => {
        const selected = filter === button;
        filter.classList.toggle("active", selected);
        filter.setAttribute("aria-pressed", String(selected));
      });
      let shown = 0;
      rows.forEach((row) => {
        const visible =
          category === "all" ||
          row.dataset.categories.split(" ").includes(category);
        const wasHidden = row.hidden;
        row.hidden = !visible;
        row.classList.remove("filter-reveal");
        if (visible) {
          shown++;
          if (wasHidden) row.classList.add("filter-reveal");
        }
      });
      filterStatus.textContent = `${shown} ${shown === 1 ? "project" : "projects"} displayed`;
      scheduleScroll();
    }),
  );

  document
    .querySelectorAll("details")
    .forEach((detail) => detail.addEventListener("toggle", scheduleScroll));
  document.querySelector("#current-year").textContent =
    new Date().getFullYear();

  // An interactive parametric knot built from a continuous mesh and projected in 3D.
  // Its linked rings and traveling signal are a visual interpretation of graph topology.
  const canvas = document.querySelector("#network");
  const context = canvas.getContext("2d");
  if (!context) return;

  const sections = 88;
  const radialSteps = 12;
  const points = [];
  const edges = [];
  const fullCircle = Math.PI * 2;
  const tubeRadius = 0.32;

  for (let section = 0; section < sections; section++) {
    const t = (section / sections) * fullCircle;
    const radius = 1.25 + 0.41 * Math.cos(3 * t);
    const centerX = radius * Math.cos(2 * t);
    const centerY = radius * Math.sin(2 * t);
    const centerZ = 0.52 * Math.sin(3 * t);

    for (let radial = 0; radial < radialSteps; radial++) {
      const angle = (radial / radialSteps) * fullCircle;
      const r = tubeRadius * (1 + 0.13 * Math.sin(3 * t));
      points.push({
        x: centerX + r * Math.cos(angle) * Math.cos(2 * t),
        y: centerY + r * Math.cos(angle) * Math.sin(2 * t),
        z: centerZ + r * Math.sin(angle),
      });
      const index = section * radialSteps + radial;
      edges.push([
        index,
        section * radialSteps + ((radial + 1) % radialSteps),
        false,
      ]);
      edges.push([
        index,
        ((section + 1) % sections) * radialSteps + radial,
        radial === 0 || radial === 6,
      ]);
    }
  }

  let width = 0;
  let height = 0;
  let deviceScale = 1;
  let pointerX = 0;
  let pointerY = 0;
  let tiltX = 0;
  let tiltY = 0;
  let animationFrame = 0;
  let visible = true;
  let elapsed = 0;
  let lastTimestamp = 0;

  const resizeCanvas = () => {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    deviceScale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * deviceScale);
    canvas.height = Math.round(height * deviceScale);
    context.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
    draw(elapsed);
  };

  function draw(time) {
    if (!width || !height) return;
    const dark = root.dataset.theme === "dark";
    const meshColor = dark ? "136, 177, 198" : "40, 75, 99";
    const signalColor = dark ? "141, 192, 194" : "60, 110, 113";
    const signalHighlight = dark ? "#d9d9d9" : "#284b63";
    const annotationColor = dark ? "#a9c4d1" : "#284b63";
    context.clearRect(0, 0, width, height);
    const centerX = width * 0.5;
    const centerY = height * 0.49;
    const scale = Math.min(width * 0.23, height * (width < 500 ? 0.22 : 0.28));
    const spin = 0.48 + time * 0.00011;
    const xAngle = -0.64 + Math.sin(time * 0.00023) * 0.18 + tiltY;
    const yAngle = 0.45 + tiltX;
    const cosSpin = Math.cos(spin);
    const sinSpin = Math.sin(spin);
    const cosX = Math.cos(xAngle);
    const sinX = Math.sin(xAngle);
    const cosY = Math.cos(yAngle);
    const sinY = Math.sin(yAngle);

    // An outer instrument ring provides a stable reference for the moving mesh.
    const ringRadius = scale * 2.04;
    context.strokeStyle = `rgba(${meshColor},.24)`;
    context.lineWidth = 0.8;
    context.beginPath();
    context.arc(centerX, centerY, ringRadius, 0, fullCircle);
    context.stroke();
    for (let tick = 0; tick < 64; tick++) {
      const angle = (tick / 64) * fullCircle;
      const length = tick % 8 === 0 ? 9 : 3;
      context.beginPath();
      context.moveTo(
        centerX + Math.cos(angle) * ringRadius,
        centerY + Math.sin(angle) * ringRadius,
      );
      context.lineTo(
        centerX + Math.cos(angle) * (ringRadius + length),
        centerY + Math.sin(angle) * (ringRadius + length),
      );
      context.stroke();
    }

    const projected = points.map((point) => {
      const x = point.x * cosSpin - point.y * sinSpin;
      const y = point.x * sinSpin + point.y * cosSpin;
      const Y = y * cosX - point.z * sinX;
      const Z = y * sinX + point.z * cosX;
      const X = x * cosY + Z * sinY;
      const depth = -x * sinY + Z * cosY;
      const perspective = 5.6 / (5.6 - depth);
      return {
        x: centerX + X * scale * perspective,
        y: centerY + Y * scale * perspective,
        depth,
      };
    });

    const signal = (time * 0.012) % sections;
    const orderedEdges = edges.map((edge) => ({
      edge,
      depth: (projected[edge[0]].depth + projected[edge[1]].depth) / 2,
    }));
    orderedEdges.sort((a, b) => a.depth - b.depth);

    for (const {
      edge: [from, to, isTrack],
      depth,
    } of orderedEdges) {
      const a = projected[from];
      const b = projected[to];
      const index = Math.floor(from / radialSteps);
      const gap = Math.abs(index - signal);
      const distance = Math.min(gap, sections - gap);
      const wave = Math.max(0, 1 - distance / 11);
      const front = Math.max(0, Math.min(1, (depth + 2.2) / 4.4));
      context.strokeStyle =
        isTrack && wave > 0.1
          ? `rgba(${signalColor},${0.31 + wave * 0.6})`
          : `rgba(${meshColor},${0.22 + front * 0.46})`;
      context.lineWidth = isTrack && wave > 0.1 ? 1.45 : 0.6 + front * 0.3;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }

    for (let i = 0; i < projected.length; i += 3) {
      const point = projected[i];
      const front = Math.max(0, Math.min(1, (point.depth + 2.2) / 4.4));
      context.fillStyle = `rgba(${signalColor},${0.18 + front * 0.64})`;
      context.beginPath();
      context.arc(point.x, point.y, 0.5 + front * 1.3, 0, fullCircle);
      context.fill();
    }

    const signalPoint = projected[Math.floor(signal) * radialSteps];
    context.fillStyle = signalHighlight;
    context.shadowColor = `rgb(${signalColor})`;
    context.shadowBlur = 17;
    context.beginPath();
    context.arc(signalPoint.x, signalPoint.y, 3.4, 0, fullCircle);
    context.fill();
    context.shadowBlur = 0;

    if (width > 350) {
      context.font = "10px Plex, monospace";
      context.fillStyle = annotationColor;
      context.textAlign = "left";
      context.fillText("X / Y / Z", 16, height * 0.18);
      const axisX = 31;
      const axisY = height * 0.22;
      context.strokeStyle = `rgb(${signalColor})`;
      context.beginPath();
      context.moveTo(axisX - 12, axisY);
      context.lineTo(axisX + 12, axisY);
      context.moveTo(axisX, axisY - 12);
      context.lineTo(axisX, axisY + 12);
      context.stroke();
    }
  }

  function frame(timestamp) {
    animationFrame = 0;
    if (!visible || document.hidden || reducedMotion.matches) return;
    if (lastTimestamp) elapsed += Math.min(timestamp - lastTimestamp, 42);
    lastTimestamp = timestamp;
    tiltX += (pointerX - tiltX) * 0.052;
    tiltY += (pointerY - tiltY) * 0.052;
    draw(elapsed);
    animationFrame = requestAnimationFrame(frame);
  }

  const start = () => {
    if (animationFrame || !visible || document.hidden || reducedMotion.matches)
      return;
    lastTimestamp = 0;
    animationFrame = requestAnimationFrame(frame);
  };

  const stop = () => {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastTimestamp = 0;
  };

  canvas.parentElement.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const rect = canvas.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.8;
    pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.7;
  });
  canvas.parentElement.addEventListener("pointerleave", () => {
    pointerX = 0;
    pointerY = 0;
  });

  new ResizeObserver(resizeCanvas).observe(canvas.parentElement);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start();
      else stop();
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });
  document.addEventListener("portfolio-theme-change", () => draw(elapsed));
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      stop();
      tiltX = 0;
      tiltY = 0;
      draw(0);
      reveals.forEach((element) => element.classList.add("visible"));
    } else start();
  });

  resizeCanvas();
  start();
})();
