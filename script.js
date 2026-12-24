document.addEventListener("DOMContentLoaded", function () {
  var root = document.documentElement;
  var STORAGE_KEY = "ravencore-theme";
  var renderWorldMapFn = null;

  /* 1. Theme Switching (Dark / Light) */
  var themeButtons = document.querySelectorAll("[data-set-theme]");

  function applyTheme(nextTheme) {
    var validTheme = nextTheme === "light" ? "light" : "dark";
    root.setAttribute("data-theme", validTheme);
    try {
      localStorage.setItem(STORAGE_KEY, validTheme);
    } catch (e) {}

    themeButtons.forEach(function (btn) {
      var btnTheme = btn.getAttribute("data-set-theme");
      btn.setAttribute("aria-pressed", String(btnTheme === validTheme));
    });

    if (typeof renderWorldMapFn === "function") {
      renderWorldMapFn();
    }
  }

  applyTheme(root.getAttribute("data-theme") || "dark");

  themeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var selected = btn.getAttribute("data-set-theme");
      applyTheme(selected);
    });
  });

  /* 2. Active Navigation Highlight */
  var navLinks = document.querySelectorAll("[data-nav]");
  var mobileLinks = document.querySelectorAll(".rc-mobile-link");

  function setActiveNav(navId) {
    navLinks.forEach(function (el) {
      el.classList.toggle("is-active", el.getAttribute("data-nav") === navId);
    });
    mobileLinks.forEach(function (el) {
      el.classList.toggle(
        "is-active",
        el.getAttribute("data-nav-target") === navId
      );
    });
  }

  document.querySelectorAll("[data-nav], [data-nav-target]").forEach(function (el) {
    el.addEventListener("click", function () {
      var target =
        el.getAttribute("data-nav") || el.getAttribute("data-nav-target");
      if (target) {
        setActiveNav(target);
      }
    });
  });

  /* 3. Dropdown Menus (Who We Are, Our Businesses) */
  var dropdownWraps = document.querySelectorAll(".rc-dropdown-wrap");

  function closeAllDropdowns() {
    dropdownWraps.forEach(function (wrap) {
      wrap.classList.remove("is-open");
      var trigger = wrap.querySelector(".rc-dropdown-trigger");
      if (trigger) trigger.setAttribute("aria-expanded", "false");
    });
  }

  dropdownWraps.forEach(function (wrap) {
    var trigger = wrap.querySelector(".rc-dropdown-trigger");
    if (!trigger) return;
    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      var wasOpen = wrap.classList.contains("is-open");
      closeAllDropdowns();
      if (!wasOpen) {
        wrap.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  /* 4. Mobile Menu Drawer */
  var mobileMenuBtn = document.getElementById("mobileMenuBtn");
  var mobileDrawer = document.getElementById("mobileDrawer");

  function setMobileMenuOpen(open) {
    if (!mobileMenuBtn || !mobileDrawer) return;
    mobileDrawer.hidden = !open;
    mobileMenuBtn.classList.toggle("is-open", open);
    mobileMenuBtn.setAttribute("aria-expanded", String(open));
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener("click", function () {
      setMobileMenuOpen(mobileDrawer.hidden);
    });
  }

  mobileLinks.forEach(function (link) {
    link.addEventListener("click", function () {
      setMobileMenuOpen(false);
    });
  });

  /* Close menus on outside click or Escape key */
  document.addEventListener("click", function (e) {
    var header = document.getElementById("siteHeader");
    if (header && !header.contains(e.target)) {
      closeAllDropdowns();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeAllDropdowns();
      setMobileMenuOpen(false);
    }
  });

  /* =========================================================================
     5. GLOBAL MARKETS: Detailed World Map + Trade Arcs + Rotating 3D Globe
     ========================================================================= */
  var worldPolys = window.RAVEN_WORLD_POLYS || [];

  /* Project [lon, lat] onto 1000x500 SVG / Canvas map (-170..185 lon, 82..-62 lat so nothing clips) */
  function projectMap(lon, lat) {
    var x = ((lon + 170) / 355) * 1000;
    var y = ((82 - lat) / 144) * 500;
    return [x, y];
  }

  /* Point-in-polygon helper for city-light dot grid */
  function pointInRing(px, py, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0];
      var yi = ring[i][1];
      var xj = ring[j][0];
      var yj = ring[j][1];
      var intersect =
        yi > py !== yj > py &&
        px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function isLandPoint(lon, lat) {
    for (var p = 0; p < worldPolys.length; p++) {
      if (pointInRing(lon, lat, worldPolys[p])) return true;
    }
    return false;
  }

  /* Pre-compute organic glowing land & city-light dots once */
  var landDots = [];
  if (worldPolys.length > 0) {
    for (var lat = -54; lat <= 74; lat += 1.65) {
      for (var lon = -168; lon <= 178; lon += 1.65) {
        if (isLandPoint(lon, lat)) {
          var h1 =
            Math.abs(Math.sin(lon * 12.9898 + lat * 78.233) * 43758.5453) % 1;
          var h2 =
            Math.abs(Math.sin(lon * 39.346 + lat * 11.135) * 24634.6345) % 1;
          var jLon = lon + (h1 - 0.5) * 1.15;
          var jLat = lat + (h2 - 0.5) * 1.15;
          var isCityCluster =
            (lon > -125 && lon < -70 && lat > 25 && lat < 50) ||
            (lon > -10 && lon < 42 && lat > 36 && lat < 58) ||
            (lon > 34 && lon < 62 && lat > 14 && lat < 36) ||
            (lon > 68 && lon < 138 && lat > 8 && lat < 44) ||
            (lon > -65 && lon < -35 && lat > -35 && lat < 5) ||
            (lon > -5 && lon < 42 && lat > -30 && lat < 15) ||
            (lon > 114 && lon < 153 && lat > -38 && lat < -16);
          landDots.push({
            lon: jLon,
            lat: jLat,
            bright: isCityCluster && h1 > 0.38,
            size: h1 > 0.72 ? 1.8 : 1.05,
            glow: h1 > 0.88 && isCityCluster,
          });
        }
      }
    }
  }

  /* Major Global City-Light Bloom Hubs */
  var CITY_BLOOMS = [
    [-74, 40.7], [-87.6, 41.8], [-118.2, 34.0], [-46.6, -23.5],
    [-0.1, 51.5], [13.4, 52.5], [2.3, 48.8], [37.6, 55.7],
    [31.2, 30.0], [3.4, 6.5], [28.0, -26.2],
    [55.3, 25.2], [46.7, 24.7], [72.8, 19.0], [77.2, 28.6],
    [103.8, 1.3], [116.4, 39.9], [121.4, 31.2], [139.7, 35.7],
    [151.2, -33.8], [144.9, -37.8]
  ];

  /* 5A. Draw Center Interactive World Map Canvas */
  var mapCanvas = document.getElementById("worldMapCanvas");
  var mapCtx = mapCanvas ? mapCanvas.getContext("2d") : null;

  function renderWorldMap() {
    if (!mapCanvas || !mapCtx || !worldPolys.length) return;
    var rect = mapCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    mapCanvas.width = Math.round(rect.width * dpr);
    mapCanvas.height = Math.round(rect.height * dpr);

    var scaleX = mapCanvas.width / 1000;
    var scaleY = mapCanvas.height / 500;
    var isDark = root.getAttribute("data-theme") !== "light";

    mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);

    /* Subtle latitude/longitude grid lines */
    mapCtx.save();
    mapCtx.strokeStyle = isDark
      ? "rgba(96, 165, 250, 0.06)"
      : "rgba(11, 22, 43, 0.04)";
    mapCtx.lineWidth = 1 * dpr;
    for (var gLon = -150; gLon <= 150; gLon += 30) {
      var gp1 = projectMap(gLon, 76);
      var gp2 = projectMap(gLon, -54);
      mapCtx.beginPath();
      mapCtx.moveTo(gp1[0] * scaleX, gp1[1] * scaleY);
      mapCtx.lineTo(gp2[0] * scaleX, gp2[1] * scaleY);
      mapCtx.stroke();
    }
    for (var gLat = -30; gLat <= 60; gLat += 30) {
      var gl1 = projectMap(-168, gLat);
      var gl2 = projectMap(178, gLat);
      mapCtx.beginPath();
      mapCtx.moveTo(gl1[0] * scaleX, gl1[1] * scaleY);
      mapCtx.lineTo(gl2[0] * scaleX, gl2[1] * scaleY);
      mapCtx.stroke();
    }
    mapCtx.restore();

    if (isDark) {
      /* Dark Mode: Glowing Geographic Continent Polygons + Golden City Lights */
      mapCtx.save();
      mapCtx.shadowColor = "rgba(56, 189, 248, 0.35)";
      mapCtx.shadowBlur = 10 * dpr;

      var landGrad = mapCtx.createLinearGradient(0, 0, 0, mapCanvas.height);
      landGrad.addColorStop(0, "rgba(18, 49, 96, 0.8)");
      landGrad.addColorStop(1, "rgba(10, 28, 60, 0.9)");
      mapCtx.fillStyle = landGrad;
      mapCtx.strokeStyle = "rgba(125, 195, 255, 0.45)";
      mapCtx.lineWidth = 1.2 * dpr;

      for (var p = 0; p < worldPolys.length; p++) {
        var ring = worldPolys[p];
        mapCtx.beginPath();
        for (var k = 0; k < ring.length; k++) {
          var pt = projectMap(ring[k][0], ring[k][1]);
          if (k === 0) mapCtx.moveTo(pt[0] * scaleX, pt[1] * scaleY);
          else mapCtx.lineTo(pt[0] * scaleX, pt[1] * scaleY);
        }
        mapCtx.closePath();
        mapCtx.fill();
        mapCtx.stroke();
      }
      mapCtx.restore();

      for (var b = 0; b < CITY_BLOOMS.length; b++) {
        var bp = projectMap(CITY_BLOOMS[b][0], CITY_BLOOMS[b][1]);
        var bx = bp[0] * scaleX;
        var by = bp[1] * scaleY;
        var br = 24 * dpr;
        var bloom = mapCtx.createRadialGradient(bx, by, 0, bx, by, br);
        bloom.addColorStop(0, "rgba(255, 212, 112, 0.34)");
        bloom.addColorStop(0.5, "rgba(236, 176, 72, 0.12)");
        bloom.addColorStop(1, "rgba(236, 176, 72, 0)");
        mapCtx.fillStyle = bloom;
        mapCtx.beginPath();
        mapCtx.arc(bx, by, br, 0, Math.PI * 2);
        mapCtx.fill();
      }

      for (var i = 0; i < landDots.length; i++) {
        var d = landDots[i];
        var dp = projectMap(d.lon, d.lat);
        var cx = dp[0] * scaleX;
        var cy = dp[1] * scaleY;

        mapCtx.beginPath();
        mapCtx.arc(cx, cy, d.size * dpr * 0.72, 0, Math.PI * 2);
        if (d.glow) {
          mapCtx.fillStyle = "rgba(255, 238, 185, 0.96)";
        } else if (d.bright) {
          mapCtx.fillStyle = "rgba(250, 204, 105, 0.84)";
        } else {
          mapCtx.fillStyle = "rgba(147, 197, 253, 0.34)";
        }
        mapCtx.fill();
      }
    } else {
      /* Light Mode: Crisp Porcelain-White Continents over Rich Sky-Sapphire Backdrop */
      mapCtx.save();
      mapCtx.shadowColor = "rgba(15, 65, 160, 0.18)";
      mapCtx.shadowBlur = 12 * dpr;
      mapCtx.shadowOffsetY = 3 * dpr;
      var lightLandGrad = mapCtx.createLinearGradient(0, 0, 0, mapCanvas.height);
      lightLandGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
      lightLandGrad.addColorStop(1, "rgba(235, 243, 255, 0.94)");
      mapCtx.fillStyle = lightLandGrad;
      mapCtx.strokeStyle = "rgba(20, 100, 216, 0.45)";
      mapCtx.lineWidth = 1.25 * dpr;

      for (var p2 = 0; p2 < worldPolys.length; p2++) {
        var ring2 = worldPolys[p2];
        mapCtx.beginPath();
        for (var k2 = 0; k2 < ring2.length; k2++) {
          var pt2 = projectMap(ring2[k2][0], ring2[k2][1]);
          if (k2 === 0) mapCtx.moveTo(pt2[0] * scaleX, pt2[1] * scaleY);
          else mapCtx.lineTo(pt2[0] * scaleX, pt2[1] * scaleY);
        }
        mapCtx.closePath();
        mapCtx.fill();
        mapCtx.stroke();
      }
      mapCtx.restore();

      for (var b2 = 0; b2 < CITY_BLOOMS.length; b2++) {
        var bp2 = projectMap(CITY_BLOOMS[b2][0], CITY_BLOOMS[b2][1]);
        var bx2 = bp2[0] * scaleX;
        var by2 = bp2[1] * scaleY;
        var br2 = 24 * dpr;
        var bloom2 = mapCtx.createRadialGradient(bx2, by2, 0, bx2, by2, br2);
        bloom2.addColorStop(0, "rgba(217, 155, 38, 0.34)");
        bloom2.addColorStop(0.55, "rgba(236, 192, 98, 0.14)");
        bloom2.addColorStop(1, "rgba(236, 192, 98, 0)");
        mapCtx.fillStyle = bloom2;
        mapCtx.beginPath();
        mapCtx.arc(bx2, by2, br2, 0, Math.PI * 2);
        mapCtx.fill();
      }

      for (var j = 0; j < landDots.length; j++) {
        var ld = landDots[j];
        var ldp = projectMap(ld.lon, ld.lat);
        var lcx = ldp[0] * scaleX;
        var lcy = ldp[1] * scaleY;

        mapCtx.beginPath();
        mapCtx.arc(lcx, lcy, (ld.bright ? 1.65 : 1.15) * dpr, 0, Math.PI * 2);
        if (ld.glow) {
          mapCtx.fillStyle = "rgba(196, 132, 18, 0.96)";
        } else if (ld.bright) {
          mapCtx.fillStyle = "rgba(218, 162, 46, 0.85)";
        } else {
          mapCtx.fillStyle = "rgba(59, 130, 246, 0.34)";
        }
        mapCtx.fill();
      }
    }
  }

  /* 5A-2. Dotted World Map & Trade Arcs in About Enterprise Section */
  var aboutMapCanvas = document.getElementById("aboutMapCanvas");
  var aboutMapCtx = aboutMapCanvas ? aboutMapCanvas.getContext("2d") : null;

  function renderAboutDottedMap() {
    if (!aboutMapCanvas || !aboutMapCtx || !worldPolys.length) return;
    var rect = aboutMapCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    aboutMapCanvas.width = Math.round(rect.width * dpr);
    aboutMapCanvas.height = Math.round(rect.height * dpr);

    var w = aboutMapCanvas.width;
    var h = aboutMapCanvas.height;
    var scaleX = w / 1000;
    var scaleY = h / 500;
    var isDark = root.getAttribute("data-theme") !== "light";

    aboutMapCtx.clearRect(0, 0, w, h);

    for (var i = 0; i < landDots.length; i++) {
      var d = landDots[i];
      var dp = projectMap(d.lon, d.lat);
      var cx = dp[0] * scaleX;
      var cy = dp[1] * scaleY;

      aboutMapCtx.beginPath();
      aboutMapCtx.arc(cx, cy, d.size * dpr * 0.72, 0, Math.PI * 2);
      if (isDark) {
        aboutMapCtx.fillStyle = d.glow
          ? "rgba(255, 224, 145, 0.9)"
          : d.bright
          ? "rgba(125, 195, 255, 0.68)"
          : "rgba(96, 165, 250, 0.34)";
      } else {
        aboutMapCtx.fillStyle = d.glow
          ? "rgba(255, 255, 255, 0.96)"
          : d.bright
          ? "rgba(255, 255, 255, 0.72)"
          : "rgba(255, 255, 255, 0.44)";
      }
      aboutMapCtx.fill();
    }

    var arcPairs = [
      [[-74, 41], [118, 36]],
      [[-10, 48], [55.3, 25.2]],
      [[55.3, 25.2], [77, 24]]
    ];

    aboutMapCtx.save();
    for (var a = 0; a < arcPairs.length; a++) {
      var p1 = projectMap(arcPairs[a][0][0], arcPairs[a][0][1]);
      var p2 = projectMap(arcPairs[a][1][0], arcPairs[a][1][1]);
      var x1 = p1[0] * scaleX;
      var y1 = p1[1] * scaleY;
      var x2 = p2[0] * scaleX;
      var y2 = p2[1] * scaleY;
      var mx = (x1 + x2) / 2;
      var my = Math.min(y1, y2) - Math.hypot(x2 - x1, y2 - y1) * 0.28;

      aboutMapCtx.beginPath();
      aboutMapCtx.moveTo(x1, y1);
      aboutMapCtx.quadraticCurveTo(mx, my, x2, y2);
      aboutMapCtx.strokeStyle = isDark
        ? "rgba(236, 192, 98, 0.68)"
        : "rgba(255, 255, 255, 0.88)";
      aboutMapCtx.lineWidth = 1.6 * dpr;
      aboutMapCtx.stroke();

      var hubPts = [[x1, y1], [x2, y2]];
      for (var hp = 0; hp < hubPts.length; hp++) {
        var hg = aboutMapCtx.createRadialGradient(
          hubPts[hp][0],
          hubPts[hp][1],
          0,
          hubPts[hp][0],
          hubPts[hp][1],
          11 * dpr
        );
        hg.addColorStop(0, isDark ? "rgba(255, 240, 185, 0.96)" : "rgba(255, 255, 255, 0.96)");
        hg.addColorStop(1, isDark ? "rgba(236, 192, 98, 0)" : "rgba(255, 255, 255, 0)");
        aboutMapCtx.fillStyle = hg;
        aboutMapCtx.beginPath();
        aboutMapCtx.arc(hubPts[hp][0], hubPts[hp][1], 11 * dpr, 0, Math.PI * 2);
        aboutMapCtx.fill();
      }
    }
    aboutMapCtx.restore();
  }

  /* 5A-3. Subtle Top-Right Dotted Map in Testimonials Section */
  var testiMapCanvas = document.getElementById("testiMapCanvas");
  var testiMapCtx = testiMapCanvas ? testiMapCanvas.getContext("2d") : null;

  function renderTestiDottedMap() {
    if (!testiMapCanvas || !testiMapCtx || !worldPolys.length) return;
    var rect = testiMapCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    testiMapCanvas.width = Math.round(rect.width * dpr);
    testiMapCanvas.height = Math.round(rect.height * dpr);

    var scaleX = testiMapCanvas.width / 1000;
    var scaleY = testiMapCanvas.height / 500;
    var isDark = root.getAttribute("data-theme") !== "light";

    testiMapCtx.clearRect(0, 0, testiMapCanvas.width, testiMapCanvas.height);

    for (var i = 0; i < landDots.length; i++) {
      var d = landDots[i];
      var dp = projectMap(d.lon, d.lat);
      var cx = dp[0] * scaleX;
      var cy = dp[1] * scaleY;

      testiMapCtx.beginPath();
      testiMapCtx.arc(cx, cy, d.size * dpr * 0.68, 0, Math.PI * 2);
      testiMapCtx.fillStyle = isDark
        ? d.glow
          ? "rgba(236, 192, 98, 0.52)"
          : "rgba(96, 165, 250, 0.24)"
        : d.glow
        ? "rgba(20, 100, 216, 0.34)"
        : "rgba(59, 130, 246, 0.22)";
      testiMapCtx.fill();
    }
  }

  renderWorldMapFn = function () {
    renderWorldMap();
    renderAboutDottedMap();
    renderTestiDottedMap();
  };
  renderWorldMapFn();
  window.addEventListener("resize", renderWorldMapFn);

  /* 5B. Build Animated SVG Trade Routes & Pins from UAE (HQ) */
  var routesSvg = document.getElementById("worldRoutesSvg");
  var MARKET_NODES = [
    {
      id: "na",
      label: "North America",
      lon: -98,
      lat: 41,
      group: "priority",
      curveLift: 110,
      dur: "3.4s",
    },
    {
      id: "sa",
      label: "South America",
      lon: -58,
      lat: -14,
      group: "priority",
      curveLift: 70,
      dur: "3.8s",
    },
    {
      id: "eu",
      label: "Europe",
      lon: 11,
      lat: 50,
      group: "priority",
      curveLift: 58,
      dur: "2.6s",
    },
    {
      id: "af",
      label: "Africa",
      lon: 17,
      lat: -2,
      group: "sourcing",
      curveLift: 48,
      dur: "2.8s",
    },
    {
      id: "me",
      label: "Middle East",
      lon: 43,
      lat: 12,
      group: "priority",
      curveLift: 18,
      dur: "2.2s",
    },
    {
      id: "as",
      label: "Asia",
      lon: 102,
      lat: 33,
      group: "sourcing",
      curveLift: 64,
      dur: "2.9s",
    },
    {
      id: "au",
      label: "Australia",
      lon: 134,
      lat: -24,
      group: "priority",
      curveLift: 62,
      dur: "3.5s",
    },
  ];

  function buildRoutesSvg() {
    if (!routesSvg) return;
    var svgNS = "http://www.w3.org/2000/svg";
    var hq = projectMap(55.3, 25.2); /* Dubai HQ */

    var defs = document.createElementNS(svgNS, "defs");
    defs.innerHTML =
      '<linearGradient id="rc-arc-grad-dark" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="#f7d683"/>' +
      '<stop offset="100%" stop-color="#eab857"/>' +
      "</linearGradient>" +
      '<filter id="rc-glow" x="-40%" y="-40%" width="180%" height="180%">' +
      '<feGaussianBlur stdDeviation="2.5" result="blur"/>' +
      '<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      "</filter>" +
      '<filter id="rc-pill-shadow" x="-25%" y="-25%" width="150%" height="160%">' +
      '<feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0f172a" flood-opacity="0.18"/>' +
      "</filter>";
    routesSvg.appendChild(defs);

    /* Curved Arcs & Traveling Light Particles */
    MARKET_NODES.forEach(function (node, idx) {
      var target = projectMap(node.lon, node.lat);
      var mx = (hq[0] + target[0]) / 2;
      var my = Math.min(hq[1], target[1]) - node.curveLift;
      var dStr =
        "M " +
        hq[0].toFixed(1) +
        " " +
        hq[1].toFixed(1) +
        " Q " +
        mx.toFixed(1) +
        " " +
        my.toFixed(1) +
        " " +
        target[0].toFixed(1) +
        " " +
        target[1].toFixed(1);

      var baseArc = document.createElementNS(svgNS, "path");
      baseArc.setAttribute("d", dStr);
      baseArc.setAttribute("class", "rc-route-arc");
      baseArc.setAttribute("data-route-group", node.group);
      baseArc.setAttribute("data-route-id", node.id);
      baseArc.setAttribute("stroke", "var(--global-route)");
      routesSvg.appendChild(baseArc);

      var flowArc = document.createElementNS(svgNS, "path");
      flowArc.setAttribute("d", dStr);
      flowArc.setAttribute("class", "rc-route-flow");
      flowArc.setAttribute("data-route-group", node.group);
      flowArc.setAttribute("stroke", "var(--global-route)");
      flowArc.style.animationDelay = -(idx * 0.4) + "s";
      routesSvg.appendChild(flowArc);

      /* Glowing Traveling Particle */
      var orb = document.createElementNS(svgNS, "circle");
      orb.setAttribute("r", "3.4");
      orb.setAttribute("fill", "#ffffff");
      orb.setAttribute("filter", "url(#rc-glow)");
      var motion = document.createElementNS(svgNS, "animateMotion");
      motion.setAttribute("dur", node.dur);
      motion.setAttribute("repeatCount", "indefinite");
      motion.setAttribute("begin", idx * 0.35 + "s");
      motion.setAttribute("path", dStr);
      orb.appendChild(motion);
      routesSvg.appendChild(orb);
    });

    /* Destination Pin Markers */
    MARKET_NODES.forEach(function (node, idx) {
      var pt = projectMap(node.lon, node.lat);
      var g = document.createElementNS(svgNS, "g");
      g.setAttribute("class", "rc-map-node");
      g.setAttribute("data-node-group", node.group);
      g.setAttribute("data-node-id", node.id);

      /* Destination glowing dot */
      var dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("cx", pt[0].toFixed(1));
      dot.setAttribute("cy", pt[1].toFixed(1));
      dot.setAttribute("r", "4");
      dot.setAttribute("fill", "var(--global-route)");
      g.appendChild(dot);

      /* Bobbing Map Pin above point */
      var pinWrap = document.createElementNS(svgNS, "g");
      pinWrap.setAttribute(
        "transform",
        "translate(" + pt[0].toFixed(1) + "," + (pt[1] - 6).toFixed(1) + ")"
      );
      var pinBob = document.createElementNS(svgNS, "g");
      pinBob.setAttribute("class", "rc-pin-bob");
      pinBob.style.animationDelay = idx * 0.3 + "s";

      var pinShape = document.createElementNS(svgNS, "path");
      pinShape.setAttribute(
        "d",
        "M0 0 C-5 -6 -8 -11 -8 -15 A8 8 0 1 1 8 -15 C8 -11 5 -6 0 0 Z"
      );
      pinShape.setAttribute("fill", "var(--global-pin-fill)");
      pinShape.setAttribute("stroke", "var(--global-pill-bg)");
      pinShape.setAttribute("stroke-width", "1.4");
      pinBob.appendChild(pinShape);

      var pinHole = document.createElementNS(svgNS, "circle");
      pinHole.setAttribute("cx", "0");
      pinHole.setAttribute("cy", "-15");
      pinHole.setAttribute("r", "3.2");
      pinHole.setAttribute("fill", "var(--global-pin-core)");
      pinBob.appendChild(pinHole);

      pinWrap.appendChild(pinBob);
      g.appendChild(pinWrap);

      /* Label Pill */
      var labelW = Math.max(70, node.label.length * 7.8 + 18);
      var labelBg = document.createElementNS(svgNS, "rect");
      labelBg.setAttribute("x", (pt[0] - labelW / 2).toFixed(1));
      labelBg.setAttribute("y", (pt[1] + 9).toFixed(1));
      labelBg.setAttribute("width", labelW);
      labelBg.setAttribute("height", "22");
      labelBg.setAttribute("rx", "11");
      labelBg.setAttribute("fill", "var(--global-pill-bg)");
      labelBg.setAttribute("stroke", "var(--global-pill-border)");
      labelBg.setAttribute("stroke-width", "1");
      labelBg.setAttribute("filter", "url(#rc-pill-shadow)");
      g.appendChild(labelBg);

      var labelText = document.createElementNS(svgNS, "text");
      labelText.setAttribute("x", pt[0].toFixed(1));
      labelText.setAttribute("y", (pt[1] + 23.5).toFixed(1));
      labelText.setAttribute("text-anchor", "middle");
      labelText.setAttribute("fill", "var(--global-pill-text)");
      labelText.setAttribute("font-size", "11.5");
      labelText.setAttribute("font-weight", "700");
      labelText.setAttribute("font-family", "Plus Jakarta Sans, sans-serif");
      labelText.textContent = node.label;
      g.appendChild(labelText);

      routesSvg.appendChild(g);
    });

    /* UAE (HQ) Central Pulsing Hub with Dubai Crest */
    var hqGroup = document.createElementNS(svgNS, "g");
    hqGroup.setAttribute("class", "rc-map-node");
    hqGroup.setAttribute("data-node-group", "hq");

    var pulse1 = document.createElementNS(svgNS, "circle");
    pulse1.setAttribute("cx", hq[0].toFixed(1));
    pulse1.setAttribute("cy", hq[1].toFixed(1));
    pulse1.setAttribute("r", "22");
    pulse1.setAttribute("fill", "none");
    pulse1.setAttribute("stroke", "var(--global-route)");
    pulse1.setAttribute("stroke-width", "2");
    pulse1.setAttribute("class", "rc-hq-pulse");
    hqGroup.appendChild(pulse1);

    var pulse2 = document.createElementNS(svgNS, "circle");
    pulse2.setAttribute("cx", hq[0].toFixed(1));
    pulse2.setAttribute("cy", hq[1].toFixed(1));
    pulse2.setAttribute("r", "22");
    pulse2.setAttribute("fill", "none");
    pulse2.setAttribute("stroke", "var(--global-route)");
    pulse2.setAttribute("stroke-width", "1.6");
    pulse2.setAttribute("class", "rc-hq-pulse rc-hq-pulse-2");
    hqGroup.appendChild(pulse2);

    /* Top Dome with Burj Silhouette (theme-reactive via CSS vars) */
    var dome = document.createElementNS(svgNS, "circle");
    dome.setAttribute("cx", hq[0].toFixed(1));
    dome.setAttribute("cy", (hq[1] - 18).toFixed(1));
    dome.setAttribute("r", "15");
    dome.setAttribute("fill", "var(--global-pin-fill)");
    dome.setAttribute("stroke", "var(--global-pin-core)");
    dome.setAttribute("stroke-width", "1.5");
    hqGroup.appendChild(dome);

    var spire = document.createElementNS(svgNS, "path");
    spire.setAttribute(
      "d",
      "M" + hq[0].toFixed(1) + " " + (hq[1] - 30).toFixed(1) +
      " L" + (hq[0] + 2).toFixed(1) + " " + (hq[1] - 19).toFixed(1) +
      " L" + (hq[0] + 4.5).toFixed(1) + " " + (hq[1] - 11).toFixed(1) +
      " L" + (hq[0] - 4.5).toFixed(1) + " " + (hq[1] - 11).toFixed(1) +
      " L" + (hq[0] - 2).toFixed(1) + " " + (hq[1] - 19).toFixed(1) + " Z"
    );
    spire.setAttribute("fill", "var(--global-pin-core)");
    hqGroup.appendChild(spire);

    var hqPill = document.createElementNS(svgNS, "rect");
    hqPill.setAttribute("x", (hq[0] - 46).toFixed(1));
    hqPill.setAttribute("y", (hq[1] - 13).toFixed(1));
    hqPill.setAttribute("width", "92");
    hqPill.setAttribute("height", "36");
    hqPill.setAttribute("rx", "18");
    hqPill.setAttribute("fill", "var(--global-pin-fill)");
    hqPill.setAttribute("stroke", "var(--global-pin-core)");
    hqPill.setAttribute("stroke-width", "1.4");
    hqPill.setAttribute("filter", "url(#rc-pill-shadow)");
    hqGroup.appendChild(hqPill);

    var hqTxt = document.createElementNS(svgNS, "text");
    hqTxt.setAttribute("x", hq[0].toFixed(1));
    hqTxt.setAttribute("y", (hq[1] + 2).toFixed(1));
    hqTxt.setAttribute("text-anchor", "middle");
    hqTxt.setAttribute("fill", "var(--global-pin-core)");
    hqTxt.setAttribute("font-size", "11.5");
    hqTxt.setAttribute("font-weight", "800");
    hqTxt.setAttribute("font-family", "Plus Jakarta Sans, sans-serif");
    hqTxt.textContent = "UAE (HQ)";
    hqGroup.appendChild(hqTxt);

    var hqSubTxt = document.createElementNS(svgNS, "text");
    hqSubTxt.setAttribute("x", hq[0].toFixed(1));
    hqSubTxt.setAttribute("y", (hq[1] + 15).toFixed(1));
    hqSubTxt.setAttribute("text-anchor", "middle");
    hqSubTxt.setAttribute("fill", "var(--global-pin-core)");
    hqSubTxt.setAttribute("font-size", "9.5");
    hqSubTxt.setAttribute("font-weight", "600");
    hqSubTxt.setAttribute("opacity", "0.88");
    hqSubTxt.setAttribute("font-family", "Plus Jakarta Sans, sans-serif");
    hqSubTxt.textContent = "Dubai";
    hqGroup.appendChild(hqSubTxt);

    routesSvg.appendChild(hqGroup);
  }

  buildRoutesSvg();

  /* Footprint Hover Highlighting */
  var fpItems = document.querySelectorAll("[data-footprint-group]");
  function highlightGroup(groupName) {
    var arcs = document.querySelectorAll(".rc-route-arc");
    var nodes = document.querySelectorAll(".rc-map-node");
    arcs.forEach(function (arc) {
      if (!groupName || groupName === "hq") {
        arc.classList.remove("is-dimmed");
        arc.classList.toggle("is-highlighted", groupName === "hq");
      } else {
        var match = arc.getAttribute("data-route-group") === groupName;
        arc.classList.toggle("is-dimmed", !match);
        arc.classList.toggle("is-highlighted", match);
      }
    });
    nodes.forEach(function (n) {
      if (!groupName) {
        n.classList.remove("is-dimmed");
      } else {
        var ng = n.getAttribute("data-node-group");
        n.classList.toggle("is-dimmed", ng !== groupName && ng !== "hq");
      }
    });
  }

  fpItems.forEach(function (item) {
    item.addEventListener("mouseenter", function () {
      highlightGroup(item.getAttribute("data-footprint-group"));
    });
    item.addEventListener("mouseleave", function () {
      highlightGroup(null);
    });
  });

  /* 5C. 3D Textured Relief Rotating Earth Horizon at Bottom */
  var earthCanvas = document.getElementById("rotatingEarthCanvas");
  var earthCtx = earthCanvas ? earthCanvas.getContext("2d") : null;
  var rotLon = 38;

  var earthTexData = null;
  var earthTexW = 0;
  var earthTexH = 0;
  var earthBump = null;
  var earthNightData = null;
  var earthNightW = 0;
  var earthNightH = 0;

  function initEarthReliefTexture() {
    if (!window.RAVEN_EARTH_TEXTURES) return;

    if (window.RAVEN_EARTH_TEXTURES.day) {
      var texImg = new Image();
      texImg.onload = function () {
        var tw = texImg.naturalWidth || 1024;
        var th = texImg.naturalHeight || 512;
        var tc = document.createElement("canvas");
        tc.width = tw;
        tc.height = th;
        var tctx = tc.getContext("2d");
        tctx.drawImage(texImg, 0, 0, tw, th);
        var raw = tctx.getImageData(0, 0, tw, th).data;
        var baked = new Uint8ClampedArray(raw.length);
        earthBump = new Float32Array(tw * th);

        for (var p = 0, total = tw * th; p < total; p++) {
          var idx = p * 4;
          var r = raw[idx];
          var g = raw[idx + 1];
          var b = raw[idx + 2];

          var maxRG = Math.max(r, g * 0.92);
          var oceanStrength = Math.max(0, Math.min(1, (b - maxRG - 6) / 26));

          var shelf = Math.min(1, (g * 0.8 + b * 0.35) / 145);
          var oWave = 0.72 + shelf * 0.34;

          var oceanR = Math.min(255, Math.max(16, 18 + oWave * 34));
          var oceanG = Math.min(255, Math.max(76, 92 + oWave * 76));
          var oceanB = Math.min(255, Math.max(150, 168 + oWave * 64));

          var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          var isIce = r > 192 && g > 192 && b > 192;
          var landR = isIce ? Math.min(250, r + 10) : Math.min(240, r * 1.16 + 16);
          var landG = isIce ? Math.min(252, g + 12) : Math.min(234, g * 1.16 + 14);
          var landB = isIce ? Math.min(255, b + 16) : Math.min(216, b * 1.02 + 6);

          baked[idx] = Math.round(oceanR * oceanStrength + landR * (1 - oceanStrength));
          baked[idx + 1] = Math.round(oceanG * oceanStrength + landG * (1 - oceanStrength));
          baked[idx + 2] = Math.round(oceanB * oceanStrength + landB * (1 - oceanStrength));
          baked[idx + 3] = 255;

          earthBump[p] = 0.3 + lum * 0.45;
        }

        earthTexData = baked;
        earthTexW = tw;
        earthTexH = th;
      };
      texImg.src = window.RAVEN_EARTH_TEXTURES.day;
    }

    if (window.RAVEN_EARTH_TEXTURES.night) {
      var nightImg = new Image();
      nightImg.onload = function () {
        var nw = nightImg.naturalWidth || 1024;
        var nh = nightImg.naturalHeight || 512;
        var nc = document.createElement("canvas");
        nc.width = nw;
        nc.height = nh;
        var nctx = nc.getContext("2d");
        nctx.drawImage(nightImg, 0, 0, nw, nh);
        var nraw = nctx.getImageData(0, 0, nw, nh).data;
        var nbaked = new Uint8ClampedArray(nraw.length);

        /* Distinct deep midnight oceans, sapphire landmasses & bright golden city lights */
        for (var q = 0, ntotal = nw * nh; q < ntotal; q++) {
          var nidx = q * 4;
          var nr = nraw[nidx];
          var ng = nraw[nidx + 1];
          var nb = nraw[nidx + 2];
          var cityLum = Math.max(0, (nr * 0.5 + ng * 0.4 + nb * 0.1 - 30) / 135);
          var glow = Math.min(1, cityLum * 1.45);
          var landLift = Math.max(0, Math.min(1, (nb - 16) / 30));

          var baseNightR = 6 + landLift * 15;
          var baseNightG = 22 + landLift * 36;
          var baseNightB = 56 + landLift * 62;

          nbaked[nidx] = Math.min(
            255,
            Math.round(baseNightR * (1 - glow) + Math.min(255, nr * 1.28 + 64) * glow)
          );
          nbaked[nidx + 1] = Math.min(
            255,
            Math.round(baseNightG * (1 - glow) + Math.min(232, ng * 1.15 + 38) * glow)
          );
          nbaked[nidx + 2] = Math.min(
            255,
            Math.round(baseNightB * (1 - glow) + Math.min(160, nb * 0.72 + 10) * glow)
          );
          nbaked[nidx + 3] = 255;
        }

        earthNightData = nbaked;
        earthNightW = nw;
        earthNightH = nh;
      };
      nightImg.src = window.RAVEN_EARTH_TEXTURES.night;
    }
  }

  initEarthReliefTexture();

  /**
   * Shared 3D bilinearly-filtered textured relief Earth renderer used by both
   * the Global Markets horizon sphere and the Why Choose round globe.
   */
  function createSphereBuffer() {
    var canvas = document.createElement("canvas");
    return { canvas: canvas, ctx: canvas.getContext("2d"), imgData: null };
  }

  function paintReliefEarthSphere(targetCtx, bufState, opts) {
    var srcData = opts.texData || earthTexData;
    var tw = opts.texW || earthTexW;
    var th = opts.texH || earthTexH;
    var isNight = Boolean(opts.isNight);
    if (!srcData || tw <= 0) return false;
    var bufW = opts.bufW;
    var bufH = opts.bufH;
    if (bufState.canvas.width !== bufW || bufState.canvas.height !== bufH) {
      bufState.canvas.width = bufW;
      bufState.canvas.height = bufH;
      bufState.imgData = bufState.ctx.createImageData(bufW, bufH);
    }

    var out = bufState.imgData.data;
    out.fill(0);

    var cx = opts.cx;
    var cy = opts.cy;
    var radius = opts.radius;
    var tiltRad = ((opts.tiltDeg || 16) * Math.PI) / 180;
    var sinT = Math.sin(tiltRad);
    var cosT = Math.cos(tiltRad);
    var rotRad = ((opts.rotLon || 0) * Math.PI) / 180;

    var lx = opts.evenLight ? -0.14 : -0.4;
    var ly = opts.evenLight ? 0.22 : 0.42;
    var lz = opts.evenLight ? 0.965 : 0.814;
    var baseMin = opts.evenLight ? 0.56 : 0.28;
    var baseGain = opts.evenLight ? 0.54 : 0.78;
    var toneScale = opts.toneScale || 1;
    var fresnelScale = opts.fresnelScale || 1;

    var minX = Math.max(0, Math.floor(cx - radius - 1));
    var maxX = Math.min(bufW - 1, Math.ceil(cx + radius + 1));
    var minY = Math.max(0, Math.floor(cy - radius - 1));
    var maxY = Math.min(bufH - 1, Math.ceil(cy + radius + 1));
    var invR = 1 / radius;
    var invTwoPi = 1 / (Math.PI * 2);
    var invPi = 1 / Math.PI;

    for (var py = minY; py <= maxY; py++) {
      var dy = (cy - py) * invR;
      var dy2 = dy * dy;
      for (var px = minX; px <= maxX; px++) {
        var dx = (px - cx) * invR;
        var r2 = dx * dx + dy2;
        if (r2 > 1.0) continue;

        var nz = Math.sqrt(1 - r2);
        var edgeAlpha = nz < 0.08 ? nz / 0.08 : 1;

        var ry = dy * cosT + nz * sinT;
        var rz = -dy * sinT + nz * cosT;

        var lat = Math.asin(Math.max(-1, Math.min(1, ry)));
        var lon = Math.atan2(dx, rz) + rotRad;

        var u = (lon * invTwoPi + 0.5) % 1;
        if (u < 0) u += 1;
        var v = 0.5 - lat * invPi;

        var fx = u * tw;
        var fy = Math.max(0, Math.min(th - 1.001, v * th));
        var tx0 = Math.floor(fx) % tw;
        var tx1 = (tx0 + 1) % tw;
        var ty0 = Math.floor(fy);
        var ty1 = Math.min(th - 1, ty0 + 1);
        var ax = fx - Math.floor(fx);
        var ay = fy - ty0;
        var w00 = (1 - ax) * (1 - ay);
        var w10 = ax * (1 - ay);
        var w01 = (1 - ax) * ay;
        var w11 = ax * ay;

        var i00 = (ty0 * tw + tx0) * 4;
        var i10 = (ty0 * tw + tx1) * 4;
        var i01 = (ty1 * tw + tx0) * 4;
        var i11 = (ty1 * tw + tx1) * 4;

        var baseR =
          srcData[i00] * w00 +
          srcData[i10] * w10 +
          srcData[i01] * w01 +
          srcData[i11] * w11;
        var baseG =
          srcData[i00 + 1] * w00 +
          srcData[i10 + 1] * w10 +
          srcData[i01 + 1] * w01 +
          srcData[i11 + 1] * w11;
        var baseB =
          srcData[i00 + 2] * w00 +
          srcData[i10 + 2] * w10 +
          srcData[i01 + 2] * w01 +
          srcData[i11 + 2] * w11;

        var diffuse;
        if (isNight) {
          diffuse = (0.78 + nz * 0.24) * toneScale;
        } else {
          var b0 = earthBump ? earthBump[ty0 * tw + tx0] : 0.4;
          var bR = earthBump ? earthBump[ty0 * tw + tx1] : 0.4;
          var bD = earthBump ? earthBump[ty1 * tw + tx0] : 0.4;
          var bumpX = Math.max(-0.22, Math.min(0.22, (bR - b0) * 0.42));
          var bumpY = Math.max(-0.22, Math.min(0.22, (bD - b0) * 0.42));

          var nX = dx - bumpX;
          var nY = dy + bumpY;
          var nDotL = Math.max(0, nX * lx + nY * ly + nz * lz);
          diffuse = (baseMin + nDotL * baseGain) * toneScale;
        }
        var fresnel = Math.pow(1 - nz, 3.0) * fresnelScale;

        var rawR = baseR * diffuse + fresnel * 54;
        var rawG = baseG * diffuse + fresnel * 124;
        var rawB = baseB * diffuse + fresnel * 204;

        var rCol = rawR > 215 ? 215 + (rawR - 215) * 0.45 : rawR;
        var gCol = rawG > 215 ? 215 + (rawG - 215) * 0.45 : rawG;
        var bCol = rawB > 225 ? 225 + (rawB - 225) * 0.45 : rawB;

        var oIdx = (py * bufW + px) * 4;
        out[oIdx] = rCol > 255 ? 255 : rCol;
        out[oIdx + 1] = gCol > 255 ? 255 : gCol;
        out[oIdx + 2] = bCol > 255 ? 255 : bCol;
        out[oIdx + 3] = Math.round(edgeAlpha * 255);
      }
    }

    bufState.ctx.putImageData(bufState.imgData, 0, 0);
    targetCtx.save();
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.drawImage(bufState.canvas, 0, 0, opts.outW, opts.outH);
    targetCtx.restore();
    return true;
  }

  var horizonBuf = createSphereBuffer();
  var lastHorizonTime = 0;

  function renderCrisp3DEarth(now) {
    if (!earthCanvas || !earthCtx) return;

    var rect = earthCanvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(rect.width * dpr);
      var h = Math.round(rect.height * dpr);
      if (earthCanvas.width !== w || earthCanvas.height !== h) {
        earthCanvas.width = w;
        earthCanvas.height = h;
      }

      var isDark = root.getAttribute("data-theme") !== "light";
      earthCtx.clearRect(0, 0, w, h);

      /* Exact horizon arc geometry matching previous size & curve */
      var radius = Math.max(w * 0.72, h * 2.55);
      var cx = w * 0.5;
      var cy = h * 0.22 + radius;

      /* 1. Subtle Sharp Outer Atmospheric Rim (no hazy fog) */
      var haloGrad = earthCtx.createRadialGradient(
        cx,
        cy,
        radius,
        cx,
        cy,
        radius * 1.016
      );
      if (isDark) {
        haloGrad.addColorStop(0, "rgba(56, 189, 248, 0.34)");
        haloGrad.addColorStop(1, "rgba(3, 10, 24, 0)");
      } else {
        haloGrad.addColorStop(0, "rgba(20, 100, 216, 0.26)");
        haloGrad.addColorStop(1, "rgba(226, 236, 254, 0)");
      }
      earthCtx.fillStyle = haloGrad;
      earthCtx.beginPath();
      earthCtx.arc(cx, cy, radius * 1.016, Math.PI, Math.PI * 2);
      earthCtx.fill();

      /* 2. Clip to Horizon Planet Sphere */
      earthCtx.save();
      earthCtx.beginPath();
      earthCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      earthCtx.clip();

      /* Crisp Luminous 3D Ocean Radial Shading (smooth at 4K, zero JPEG banding) */
      var oceanGrad = earthCtx.createRadialGradient(
        cx,
        cy - radius * 0.88,
        radius * 0.04,
        cx,
        cy,
        radius
      );
      if (isDark) {
        oceanGrad.addColorStop(0, "#0e3b82");
        oceanGrad.addColorStop(0.55, "#061b44");
        oceanGrad.addColorStop(1, "#020b1f");
      } else {
        oceanGrad.addColorStop(0, "#2f85ff");
        oceanGrad.addColorStop(0.55, "#165ed1");
        oceanGrad.addColorStop(1, "#0b398f");
      }
      earthCtx.fillStyle = oceanGrad;
      earthCtx.fillRect(0, 0, w, h);

      /* 3. Render Full Continuous 3D Textured Earth Sphere (zero polygon clip cutouts) */
      var hTiltDeg = -34;
      var hTiltRad = (hTiltDeg * Math.PI) / 180;
      var hSinT = Math.sin(hTiltRad);
      var hCosT = Math.cos(hTiltRad);
      var hRotRad = (rotLon * Math.PI) / 180;

      var hBufW = Math.min(1440, Math.max(480, Math.round(w)));
      var hBufH = Math.max(160, Math.round((hBufW / w) * h));
      paintReliefEarthSphere(earthCtx, horizonBuf, {
        bufW: hBufW,
        bufH: hBufH,
        outW: w,
        outH: h,
        cx: hBufW * 0.5,
        cy: (cy / h) * hBufH,
        radius: (radius / w) * hBufW,
        tiltDeg: hTiltDeg,
        rotLon: rotLon,
        texData: isDark ? earthNightData : earthTexData,
        texW: isDark ? earthNightW : earthTexW,
        texH: isDark ? earthNightH : earthTexH,
        isNight: isDark,
        evenLight: !isDark,
        toneScale: isDark ? 1.0 : 0.96,
        fresnelScale: isDark ? 0.55 : 0.45,
      });

      /* 4. Crisp Subtle Vector Coastlines Overlay (4K sharp edges over textured continents) */
      function projectHorizonVec(lonDeg, latDeg) {
        var lam = (lonDeg * Math.PI) / 180 - hRotRad;
        var phi = (latDeg * Math.PI) / 180;
        var cosPhi = Math.cos(phi);
        var x3 = cosPhi * Math.sin(lam);
        var y3 = Math.sin(phi);
        var z3 = cosPhi * Math.cos(lam);

        var dy = y3 * hCosT - z3 * hSinT;
        var nz = y3 * hSinT + z3 * hCosT;
        if (nz < 0) {
          var len = Math.hypot(x3, dy) || 1;
          return [cx + (x3 / len) * radius, cy - (dy / len) * radius, nz];
        }
        return [cx + x3 * radius, cy - dy * radius, nz];
      }

      if (worldPolys.length > 0) {
        earthCtx.beginPath();
        for (var p = 0; p < worldPolys.length; p++) {
          var ring = worldPolys[p];
          var hasFront = false;
          var pts = [];
          for (var k = 0; k < ring.length; k++) {
            var gp = projectHorizonVec(ring[k][0], ring[k][1]);
            if (gp[2] > 0.01) hasFront = true;
            pts.push(gp);
          }
          if (!hasFront) continue;
          for (var m = 0; m < pts.length; m++) {
            if (m === 0) earthCtx.moveTo(pts[m][0], pts[m][1]);
            else earthCtx.lineTo(pts[m][0], pts[m][1]);
          }
          earthCtx.closePath();
        }

        earthCtx.strokeStyle = isDark
          ? "rgba(125, 211, 252, 0.34)"
          : "rgba(255, 255, 255, 0.42)";
        earthCtx.lineWidth = 1.05 * dpr;
        earthCtx.stroke();
      }

      /* 5. Gentle Contrast Scrim Behind White Stats */
      var scrim = earthCtx.createLinearGradient(0, h * 0.12, 0, h);
      if (isDark) {
        scrim.addColorStop(0, "rgba(3, 12, 30, 0.06)");
        scrim.addColorStop(0.55, "rgba(3, 12, 30, 0.2)");
        scrim.addColorStop(1, "rgba(3, 12, 30, 0.14)");
      } else {
        scrim.addColorStop(0, "rgba(8, 36, 92, 0.08)");
        scrim.addColorStop(0.55, "rgba(8, 36, 92, 0.22)");
        scrim.addColorStop(1, "rgba(8, 36, 92, 0.14)");
      }
      earthCtx.fillStyle = scrim;
      earthCtx.fillRect(0, 0, w, h);

      /* 6. Crisp 2px Horizon Edge Line */
      var rimLine = earthCtx.createLinearGradient(0, 0, w, 0);
      if (isDark) {
        rimLine.addColorStop(0.08, "rgba(56, 189, 248, 0.38)");
        rimLine.addColorStop(0.55, "rgba(255, 228, 156, 0.95)");
        rimLine.addColorStop(0.92, "rgba(56, 189, 248, 0.38)");
      } else {
        rimLine.addColorStop(0.08, "rgba(147, 197, 253, 0.52)");
        rimLine.addColorStop(0.55, "rgba(255, 255, 255, 0.98)");
        rimLine.addColorStop(0.92, "rgba(147, 197, 253, 0.52)");
      }
      earthCtx.strokeStyle = rimLine;
      earthCtx.lineWidth = 2.2 * dpr;
      earthCtx.beginPath();
      earthCtx.arc(cx, cy, radius - 1 * dpr, Math.PI * 1.15, Math.PI * 1.85);
      earthCtx.stroke();

      earthCtx.restore();
    }

    var dt = lastHorizonTime ? Math.min(0.06, (now - lastHorizonTime) / 1000) : 0.016;
    lastHorizonTime = now || performance.now();
    rotLon = (rotLon + dt * 10) % 360;
    requestAnimationFrame(renderCrisp3DEarth);
  }

  if (earthCanvas && earthCtx) {
    requestAnimationFrame(renderCrisp3DEarth);
  }

  /* 5D. Smooth Count-Up Animation for Global Metrics */
  var statValues = document.querySelectorAll("[data-count-target]");
  var statsGrid = document.getElementById("globalStatsGrid");
  var statsAnimated = false;

  function runCountUp() {
    if (statsAnimated) return;
    statsAnimated = true;
    statValues.forEach(function (el) {
      var target = parseInt(el.getAttribute("data-count-target"), 10);
      var suffix = el.getAttribute("data-count-suffix") || "";
      var start = 0;
      var duration = 1400;
      var startTime = performance.now();

      function tick(now) {
        var progress = Math.min(1, (now - startTime) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        var current = Math.round(start + (target - start) * eased);
        el.textContent = String(current) + suffix;
        if (progress < 1) {
          requestAnimationFrame(tick);
        }
      }
      requestAnimationFrame(tick);
    });
  }

  if (statsGrid && "IntersectionObserver" in window) {
    var obs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            runCountUp();
            obs.disconnect();
          }
        });
      },
      { threshold: 0.25 }
    );
    obs.observe(statsGrid);
  }

  /* 6. Why Choose Section: Bottom-Left Grand 3D Earth Horizon Dome + Progress Bars + Card Stats */
  var whyGlobeCanvas = document.getElementById("whyGlobeCanvas");
  var whyGlobeCtx = whyGlobeCanvas ? whyGlobeCanvas.getContext("2d") : null;
  var whySphereBuf = createSphereBuffer();
  var whyRotLon = 24;
  var lastWhyTime = 0;

  function renderWhy3DEarth(now) {
    if (!whyGlobeCanvas || !whyGlobeCtx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = whyGlobeCanvas.clientWidth || 520;
    var cssH = whyGlobeCanvas.clientHeight || 248;
    var targetW = Math.round(cssW * dpr);
    var targetH = Math.round(cssH * dpr);

    if (whyGlobeCanvas.width !== targetW || whyGlobeCanvas.height !== targetH) {
      whyGlobeCanvas.width = targetW;
      whyGlobeCanvas.height = targetH;
    }

    var w = whyGlobeCanvas.width;
    var h = whyGlobeCanvas.height;
    whyGlobeCtx.clearRect(0, 0, w, h);

    var bufScale = 1.5;
    var bufW = Math.max(360, Math.round(cssW * bufScale));
    var bufH = Math.max(180, Math.round(cssH * bufScale));
    var isDark = root.getAttribute("data-theme") !== "light";
    var cx = bufW * 0.48;
    var radius = Math.max(bufW * 0.44, bufH * 1.02);
    var cy = bufH * 0.14 + radius;

    var haloX = (cx / bufW) * w;
    var haloY = (cy / bufH) * h;
    var haloR = (radius / bufW) * w;

    /* 1. Tight Crisp Outer Atmospheric Horizon Glow (Golden in Dark, Ice-Blue in Light) */
    var outerGlow = whyGlobeCtx.createRadialGradient(
      haloX,
      haloY,
      haloR,
      haloX,
      haloY,
      haloR * 1.05
    );
    outerGlow.addColorStop(
      0,
      isDark ? "rgba(236, 192, 98, 0.34)" : "rgba(147, 197, 253, 0.46)"
    );
    outerGlow.addColorStop(1, "rgba(10, 36, 78, 0)");
    whyGlobeCtx.fillStyle = outerGlow;
    whyGlobeCtx.beginPath();
    whyGlobeCtx.arc(haloX, haloY, haloR * 1.05, Math.PI, Math.PI * 2);
    whyGlobeCtx.fill();

    /* 2. Draw Rising Grand 3D Earth Dome (Golden Night City Lights in Dark Theme, Relief Day Earth in Light Theme) */
    if (
      paintReliefEarthSphere(whyGlobeCtx, whySphereBuf, {
        bufW: bufW,
        bufH: bufH,
        outW: w,
        outH: h,
        cx: cx,
        cy: cy,
        radius: radius,
        tiltDeg: 18,
        rotLon: whyRotLon,
        texData: isDark ? earthNightData : earthTexData,
        texW: isDark ? earthNightW : earthTexW,
        texH: isDark ? earthNightH : earthTexH,
        isNight: isDark,
        evenLight: !isDark,
        toneScale: isDark ? 1.0 : 1.0,
        fresnelScale: isDark ? 0.55 : 0.72,
      })
    ) {
      whyGlobeCtx.save();
      var arcRim = whyGlobeCtx.createLinearGradient(0, 0, w, 0);
      if (isDark) {
        arcRim.addColorStop(0.08, "rgba(236, 192, 98, 0.32)");
        arcRim.addColorStop(0.48, "rgba(253, 230, 138, 0.94)");
        arcRim.addColorStop(0.88, "rgba(236, 192, 98, 0.24)");
      } else {
        arcRim.addColorStop(0.06, "rgba(147, 197, 253, 0.4)");
        arcRim.addColorStop(0.38, "rgba(224, 242, 254, 0.92)");
        arcRim.addColorStop(0.84, "rgba(96, 165, 250, 0.25)");
      }
      whyGlobeCtx.strokeStyle = arcRim;
      whyGlobeCtx.lineWidth = 1.8 * dpr;
      whyGlobeCtx.beginPath();
      whyGlobeCtx.arc(haloX, haloY, haloR - 0.5 * dpr, Math.PI * 1.15, Math.PI * 1.85);
      whyGlobeCtx.stroke();
      whyGlobeCtx.restore();
    }

    var dtWhy = lastWhyTime ? Math.min(0.06, (now - lastWhyTime) / 1000) : 0.016;
    lastWhyTime = now || performance.now();
    whyRotLon = (whyRotLon + dtWhy * 14) % 360;
    requestAnimationFrame(renderWhy3DEarth);
  }

  if (whyGlobeCanvas && whyGlobeCtx) {
    requestAnimationFrame(renderWhy3DEarth);
  }

  /* 6B. Animate Why Choose Donut Rings & Card Counters on Scroll */
  var WHY_RING_CIRCUMFERENCE = 2 * Math.PI * 44;
  var whySection = document.getElementById("why-choose");
  var whyRings = document.querySelectorAll(".rc-why-ring-progress[data-ring-pct]");
  var whyRingLabels = document.querySelectorAll("[data-ring-target]");
  var whyCounters = document.querySelectorAll("[data-why-target]");
  var whyAnimated = false;

  function runWhyAnimations() {
    if (whyAnimated) return;
    whyAnimated = true;

    whyRings.forEach(function (circle) {
      var pct = parseFloat(circle.getAttribute("data-ring-pct")) || 0;
      var offset = WHY_RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, pct)) / 100);
      circle.style.strokeDashoffset = offset.toFixed(2);
    });

    whyRingLabels.forEach(function (el) {
      var target = parseInt(el.getAttribute("data-ring-target"), 10);
      var startTime = performance.now();
      var duration = 1250;

      function tickRing(now) {
        var progress = Math.min(1, (now - startTime) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        var current = Math.round(target * eased);
        el.textContent = String(current) + "%";
        if (progress < 1) {
          requestAnimationFrame(tickRing);
        }
      }
      requestAnimationFrame(tickRing);
    });

    whyCounters.forEach(function (el) {
      var target = parseInt(el.getAttribute("data-why-target"), 10);
      var suffix = el.getAttribute("data-why-suffix") || "";
      var startTime = performance.now();
      var duration = 1250;

      function tickWhy(now) {
        var progress = Math.min(1, (now - startTime) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        var current = Math.round(target * eased);
        el.textContent = String(current) + suffix;
        if (progress < 1) {
          requestAnimationFrame(tickWhy);
        }
      }
      requestAnimationFrame(tickWhy);
    });
  }

  if (whySection && "IntersectionObserver" in window) {
    var whyObs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            runWhyAnimations();
            whyObs.disconnect();
          }
        });
      },
      { threshold: 0.2 }
    );
    whyObs.observe(whySection);
  } else {
    runWhyAnimations();
  }

  /* 7. Our Diversified Enterprises Interactive Expanding Accordion */
  var entPanels = document.querySelectorAll(".rc-ent-panel[data-ent-panel]");

  function activateEntPanel(targetPanel) {
    if (!targetPanel || targetPanel.classList.contains("is-active")) return;
    entPanels.forEach(function (panel) {
      panel.classList.toggle("is-active", panel === targetPanel);
    });
  }

  entPanels.forEach(function (panel) {
    panel.addEventListener("mouseenter", function () {
      activateEntPanel(panel);
    });
    panel.addEventListener("focus", function () {
      activateEntPanel(panel);
    });
    panel.addEventListener("click", function () {
      activateEntPanel(panel);
    });
  });

  /* 7B. Testimonials Carousel Controls + Smooth Auto-Slide */
  var testiSection = document.getElementById("insights");
  var testiCards = document.querySelectorAll(".rc-testi-card[data-testi-index]");
  var testiDots = document.querySelectorAll(".rc-testi-dot[data-testi-dot]");
  var testiPrevBtn = document.getElementById("testiPrevBtn");
  var testiNextBtn = document.getElementById("testiNextBtn");
  var activeTestiIdx = 1;
  var testiAutoTimer = null;
  var testiSwapTimeout = null;

  function setActiveTestimonial(nextIdx) {
    if (!testiCards.length) return;
    var count = testiCards.length;
    var targetIdx = ((nextIdx % count) + count) % count;

    var leftIdx = (targetIdx + count - 1) % count;
    var rightIdx = (targetIdx + 1) % count;

    if (testiSwapTimeout) {
      clearTimeout(testiSwapTimeout);
    }

    testiCards.forEach(function (card) {
      var idx = parseInt(card.getAttribute("data-testi-index"), 10);
      var prevSlot = card.getAttribute("data-slot");
      var nextSlot =
        idx === leftIdx ? "left" : idx === targetIdx ? "center" : "right";

      var isBackSwap =
        (prevSlot === "left" && nextSlot === "right") ||
        (prevSlot === "right" && nextSlot === "left");

      card.classList.toggle("is-back-swap", Boolean(isBackSwap));
      card.setAttribute("data-slot", nextSlot);
      card.classList.toggle("is-active", idx === targetIdx);
    });

    activeTestiIdx = targetIdx;

    testiSwapTimeout = setTimeout(function () {
      testiCards.forEach(function (card) {
        card.classList.remove("is-back-swap");
      });
    }, 760);

    testiDots.forEach(function (dot) {
      var idx = parseInt(dot.getAttribute("data-testi-dot"), 10);
      var isCur = idx === targetIdx;
      dot.classList.toggle("is-active", isCur);
      dot.setAttribute("aria-selected", String(isCur));
    });
  }

  function startTestiAuto() {
    if (testiAutoTimer) clearInterval(testiAutoTimer);
    testiAutoTimer = setInterval(function () {
      setActiveTestimonial(activeTestiIdx + 1);
    }, 4200);
  }

  function stopTestiAuto() {
    if (testiAutoTimer) {
      clearInterval(testiAutoTimer);
      testiAutoTimer = null;
    }
  }

  function restartTestiAuto() {
    stopTestiAuto();
    startTestiAuto();
  }

  if (testiCards.length) {
    setActiveTestimonial(1);
    startTestiAuto();

    testiCards.forEach(function (card) {
      card.addEventListener("click", function () {
        var idx = parseInt(card.getAttribute("data-testi-index"), 10);
        setActiveTestimonial(idx);
        restartTestiAuto();
      });
    });

    testiDots.forEach(function (dot) {
      dot.addEventListener("click", function () {
        var idx = parseInt(dot.getAttribute("data-testi-dot"), 10);
        setActiveTestimonial(idx);
        restartTestiAuto();
      });
    });

    if (testiPrevBtn) {
      testiPrevBtn.addEventListener("click", function () {
        setActiveTestimonial(activeTestiIdx - 1);
        restartTestiAuto();
      });
    }

    if (testiNextBtn) {
      testiNextBtn.addEventListener("click", function () {
        setActiveTestimonial(activeTestiIdx + 1);
        restartTestiAuto();
      });
    }

    if (testiSection) {
      testiSection.addEventListener("mouseenter", stopTestiAuto);
      testiSection.addEventListener("mouseleave", startTestiAuto);
      testiSection.addEventListener("focusin", stopTestiAuto);
      testiSection.addEventListener("focusout", startTestiAuto);
    }
  }

  /* 8. Partner CTA Banner Rotating 3D Globe on Far Right */
  var ctaGlobeCanvas = document.getElementById("ctaGlobeCanvas");
  var ctaGlobeCtx = ctaGlobeCanvas ? ctaGlobeCanvas.getContext("2d") : null;
  var ctaSphereBuf = document.createElement("canvas");
  var ctaRotLon = 62;
  var lastCtaTime = 0;

  function renderCta3DEarth(now) {
    if (!ctaGlobeCanvas || !ctaGlobeCtx) return;
    var rect = ctaGlobeCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      requestAnimationFrame(renderCta3DEarth);
      return;
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(rect.width * dpr);
    var h = Math.round(rect.height * dpr);
    if (ctaGlobeCanvas.width !== w || ctaGlobeCanvas.height !== h) {
      ctaGlobeCanvas.width = w;
      ctaGlobeCanvas.height = h;
    }

    var isDark = root.getAttribute("data-theme") !== "light";
    var cx = w * 0.56;
    var cy = h * 0.62;
    var radius = Math.min(w * 0.44, h * 0.48);

    ctaGlobeCtx.clearRect(0, 0, w, h);

    if (
      paintReliefEarthSphere(ctaGlobeCtx, ctaSphereBuf, {
        bufW: Math.min(360, Math.round(w)),
        bufH: Math.min(360, Math.round(h)),
        outW: w,
        outH: h,
        cx: cx,
        cy: cy,
        radius: radius,
        tiltDeg: 14,
        rotLon: ctaRotLon,
        texData: isDark ? earthNightData : earthTexData,
        texW: isDark ? earthNightW : earthTexW,
        texH: isDark ? earthNightH : earthTexH,
        isNight: isDark,
        evenLight: !isDark,
        toneScale: 0.95,
        fresnelScale: 0.65,
      })
    ) {
      ctaGlobeCtx.save();
      var ctaRim = ctaGlobeCtx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      ctaRim.addColorStop(0.1, isDark ? "rgba(253, 230, 138, 0.72)" : "rgba(59, 130, 246, 0.62)");
      ctaRim.addColorStop(0.85, isDark ? "rgba(236, 192, 98, 0.16)" : "rgba(20, 100, 216, 0.16)");
      ctaGlobeCtx.strokeStyle = ctaRim;
      ctaGlobeCtx.lineWidth = 1.6 * dpr;
      ctaGlobeCtx.beginPath();
      ctaGlobeCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctaGlobeCtx.stroke();
      ctaGlobeCtx.restore();
    }

    var dtCta = lastCtaTime ? Math.min(0.06, (now - lastCtaTime) / 1000) : 0.016;
    lastCtaTime = now || performance.now();
    ctaRotLon = (ctaRotLon + dtCta * 12) % 360;
    requestAnimationFrame(renderCta3DEarth);
  }

  if (ctaGlobeCanvas && ctaGlobeCtx) {
    requestAnimationFrame(renderCta3DEarth);
  }

  /* 9. Footer Newsletter Subscription Feedback */
  var newsletterForm = document.getElementById("footerNewsletterForm");
  var emailInput = document.getElementById("footerEmailInput");
  var newsStatus = document.getElementById("footerNewsStatus");

  if (newsletterForm && emailInput && newsStatus) {
    newsletterForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = emailInput.value.trim();
      if (!val) return;
      newsStatus.textContent = "Subscribed: " + val;
      emailInput.value = "";
    });
  }
});
