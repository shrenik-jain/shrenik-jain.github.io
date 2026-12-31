/**
 * Vector
 */
function Vector(x, y) {
	this.x = x || 0;
	this.y = y || 0;
}

Vector.add = function(a, b) {
	return new Vector(a.x + b.x, a.y + b.y);
};

Vector.sub = function(a, b) {
	return new Vector(a.x - b.x, a.y - b.y);
};

Vector.scale = function(v, s) {
	return v.clone().scale(s);
};

Vector.random = function() {
	return new Vector(Math.random() * 2 - 1, Math.random() * 2 - 1);
};

Vector.prototype = {
	set: function(x, y) {
		if (typeof x === "object") {
			y = x.y;
			x = x.x;
		}
		this.x = x || 0;
		this.y = y || 0;
		return this;
	},

	add: function(v) {
		this.x += v.x;
		this.y += v.y;
		return this;
	},

	sub: function(v) {
		this.x -= v.x;
		this.y -= v.y;
		return this;
	},

	scale: function(s) {
		this.x *= s;
		this.y *= s;
		return this;
	},

	length: function() {
		return Math.sqrt(this.x * this.x + this.y * this.y);
	},

	lengthSq: function() {
		return this.x * this.x + this.y * this.y;
	},

	normalize: function() {
		var m = Math.sqrt(this.x * this.x + this.y * this.y);
		if (m) {
			this.x /= m;
			this.y /= m;
		}
		return this;
	},

	angle: function() {
		return Math.atan2(this.y, this.x);
	},

	angleTo: function(v) {
		var dx = v.x - this.x,
			dy = v.y - this.y;
		return Math.atan2(dy, dx);
	},

	distanceTo: function(v) {
		var dx = v.x - this.x,
			dy = v.y - this.y;
		return Math.sqrt(dx * dx + dy * dy);
	},

	distanceToSq: function(v) {
		var dx = v.x - this.x,
			dy = v.y - this.y;
		return dx * dx + dy * dy;
	},

	lerp: function(v, t) {
		this.x += (v.x - this.x) * t;
		this.y += (v.y - this.y) * t;
		return this;
	},

	clone: function() {
		return new Vector(this.x, this.y);
	},

	toString: function() {
		return "(x:" + this.x + ", y:" + this.y + ")";
	}
};

class GravityPoint extends Vector {
  constructor(x, y, radius) {
    super(x, y);
    this.radius = this.currentRadius = radius;
    this._spin = Math.random() * Math.PI * 2;
    this._diskTilt = -.23 + (this._spin / Math.PI - 1) * .16;
    this._pulse = 0;
    this.birth = 21;
    this.merge = null;
    this.neighbor = null;
    this._collapsing = false;
    this.dragging = false;
  }

  startDrag(point) {
    this.offset = Vector.sub(point, this);
    this.dragging = true;
  }

  drag(point) {
    this.set(point.x - this.offset.x, point.y - this.offset.y);
  }

  endDrag() {
    this.dragging = false;
  }

  collapse() {
    if (this._collapsing) return;
    this.merge = null;
    this._collapsing = true;
    this.initialRadius = this.currentRadius;
    this.age = 0;
  }

  update() {
    this._spin += .009;
    this._pulse += Math.PI / 210;
    if (this.birth < 21) this.birth++;
    if (this.radius > GravityPoint.RADIUS_LIMIT) this.collapse();
    if (this._collapsing) {
      const t = Math.min(1, ++this.age / 34);
      this.currentRadius = this.initialRadius * (1 - t * t * (3 - 2 * t));
      this.destroyed = t === 1;
    } else {
      this.currentRadius += (this.radius - this.currentRadius) * .085;
    }
  }
}

class Particle extends Vector {
  constructor(x, y, radius) {
    super(x, y);
    this.radius = radius;
    this._speed = new Vector();
    this.drift = Vector.random().scale(.22);
    this.cooldown = 0;
    this.orbit = .58 + Math.random() * .36;
  }

  update() {
    this._speed.scale(.995);
    if (this._speed.lengthSq() > 256) this._speed.normalize().scale(16);
    this.add(this._speed);
  }
}

(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const canvas = byId('c');
  const ctx = canvas.getContext('2d');
  const sky = byId('sky').getContext('2d');
  const trails = document.createElement('canvas').getContext('2d');
  const dialog = document.querySelector('dialog');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 700px), (pointer: coarse)');
  const particles = [], gravities = [], ripples = [], stars = [];
  const breeze = new Vector();
  let resolution = 1.5, slowFrames = 0, fastFrames = 0;
  const cursor = new Vector();
  const tau = Math.PI * 2;
  const themes = {
    Signature: ['#709fff', '#bc94ff', '#ff8eaf'],
    Aurora: ['#48edbb', '#63ddff', '#aa88ff'],
    Solar: ['#ffdb84', '#ff9853', '#ff4267'],
    Stardust: ['#97a9c3', '#d1daea', '#ffffff'],
    Midnight: ['#706bff', '#578cff', '#63d1ff']
  };
  let colors = themes.Signature;
  let width = 0, height = 0, ink, frame, lastTime, elapsed = 0;
  let paused = reduced.matches, held, pointer, lastTap, keyboard = false;
  let introTimer, idleTimer, statusTimer;
  const ranges = [...document.querySelectorAll('input[type=range]')];
  const count = byId('count'), strength = byId('gravity'), size = byId('size'), limit = byId('limit');

  function circle(context, x, y, radius, fill) {
    context.beginPath();
    context.arc(x, y, radius, 0, tau);
    context.fillStyle = fill;
    context.fill();
  }

  // Cache the distant stars and dust on a separate canvas. Only the near
  // particles and black holes have to be redrawn on animation frames.
  function paintSky() {
    let seed = 73;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }
    const [a, b, c] = colors;
    const span = Math.hypot(width, height);
    sky.clearRect(0, 0, width, height);
    function haze(x, y, radius, color) {
      const glow = sky.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, color.slice(0, 7) + '00');
      sky.fillStyle = glow;
      sky.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    haze(width * .13, height * .72, span * .41, a + '12');
    haze(width * .88, height * .28, span * .36, b + '0e');
    haze(width * .5, height * .48, span * .36, b + '08');
    stars.length = 0;
    for (let i = 0; i < Math.min(1800, width * height / 935); i++) {
      const x = random() * width, y = random() * height;
      sky.globalAlpha = .1 + random() * .48;
      const radius = .26 + random() ** 4 * .74;
      // Keep one layer of pinpoints separate for the moving lens.
      if (i % 3 === 1) stars.push({x, y, radius});
      else circle(sky, x, y, radius, '#eef2ff');
      if (i % 36 === 0) haze(x, y, 6, b + '40');
    }
    sky.save();
    sky.translate(width / 2, height * .49);
    sky.rotate(width < height ? -.54 : -.28);
    const rx = Math.max(width * .43, Math.min(height * .41, width * .72));
    const ry = Math.min(height * .31, rx * .62);
    const gradient = sky.createLinearGradient(-rx, 0, rx, 0);
    [a, b, c].forEach((color, i) => gradient.addColorStop(i / 2, color));
    sky.strokeStyle = gradient;
    sky.globalCompositeOperation = 'lighter';
    // Broken elliptical filaments and a fine, uneven band of stardust.
    for (let i = 0; i < 32; i++) {
      const scale = .87 + random() * .32;
      const angle = random() * tau;
      sky.globalAlpha = .018 + random() * .075;
      sky.lineWidth = .3 + random() * .54;
      sky.beginPath();
      sky.ellipse(0, 0, rx * scale, ry * scale, (random() - .5) * .18, angle, angle + random() * 2.6);
      sky.stroke();
    }
    for (let i = 0; i < Math.min(13500, span * 7.5); i++) {
      const angle = random() * tau;
      const scatter = (random() - .5) * (.08 + random() ** 2 * .85);
      const x = Math.cos(angle) * rx * (1 + scatter);
      const y = Math.sin(angle) * ry * (1 + scatter) + Math.sin(angle * 3) * ry * .06;
      sky.globalAlpha = random() ** 3 * .56;
      const radius = .2 + random() ** 6 * .95;
      circle(sky, x, y, radius, gradient);
      if (i % 100 === 0) haze(x, y, 4 + random() * 9, (x < 0 ? a : c) + '4a');
    }
    sky.restore();
    sky.globalAlpha = 1;
    ink = trails.createLinearGradient(0, height, width, 0);
    colors.forEach((color, i) => ink.addColorStop(i / 2, color));
  }

  function resize() {
    const sx = innerWidth / (width || innerWidth), sy = innerHeight / (height || innerHeight);
    width = innerWidth;
    height = innerHeight;
    for (const point of [...particles, ...gravities, ...ripples, cursor]) {
      point.x *= sx;
      point.y *= sy;
    }
    const ratio = Math.min(devicePixelRatio, mobile.matches ? resolution : 2, Math.sqrt(3600000 / (width * height)));
    for (const context of [ctx, trails, sky]) {
      context.canvas.width = Math.round(width * ratio);
      context.canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    clearTrails();
    paintSky();
    draw();
  }

  function setParticles() {
    const total = count.valueAsNumber;
    if (particles.length > total) particles.length = total;
    while (particles.length < total) {
      const p = new Particle(Math.random() * width, Math.random() * height, .36 + Math.random() ** 3 * .95);
      p._speed.set(p.drift);
      particles.push(p);
    }
  }

  function ring(x, y, r, color, opacity) {
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.stroke();
  }

  // Fade only the foreground stream, ending 2.9 shadow radii from the center.
  function diskFade(edge) {
    const t = Math.min(1, Math.max(0, (edge - 1.15) / 1.75));
    return 1 - t * t * (3 - 2 * t);
  }

  // Cache the projected disk in shadow-radius units. The two bent images
  // of the far side meet the near edge at the tips of the crescent.
  let diskTexture;
  function makeDisk() {
    const texture = document.createElement('canvas');
    texture.width = 480;
    texture.height = 288;
    const surface = texture.getContext('2d');
    const pixels = surface.createImageData(texture.width, texture.height);
    const [blue, violet, rose] = colors.map(hex =>
      [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));
    const gaussian = t => Math.exp(-t * t);
    const clamp = t => Math.min(1, Math.max(0, t));
    let seed = 107;
    for (let i = 0; i < pixels.data.length; i += 4) {
      const x = ((i / 4) % texture.width + .5) / 60 - 4;
      const y = (Math.floor(i / 4 / texture.width) + .5) / 60 - 2.4;
      const r = Math.sqrt(x * x + y * y);
      const edge = Math.abs(x);
      // The approaching side is brighter and cooler than the receding side.
      const shift = x / Math.sqrt(.55 + x * x);
      const beam = 1 - .46 * shift;
      const arc = Math.sqrt(x * x * .67 + y * y) - 1.12;
      const above = y < 0;
      const bend = (above ? arc : r - 1.045) / (above ? .145 : .072);
      const far = (above ? 1 : .45) * clamp((r - .98) * 25) * clamp(Math.abs(y) * 5) *
        (.8 * gaussian(bend) + .32 * gaussian(bend / 2.3) + .52 * gaussian(bend * 4));
      const plane = y - .17 - .07 * gaussian(x / 1.4);
      const band = plane / (.087 + .026 * edge);
      const taper = gaussian(x / 2.45) * diskFade(edge);
      const near = .8 * taper * (1.15 * gaussian(band) + .45 * gaussian(band / 2.2) +
        1.35 * gaussian((band + .35) * 3.5));
      // Fine variations along the projected gas stream, fixed between frames.
      seed = seed * 16807 % 2147483647;
      const depth = near > far ? band : bend;
      const grain = .80 + .3 * seed / 2147483647 + .14 * Math.sin(depth * 12 + x * 2) +
        .12 * Math.sin(depth * 26 - x * 3 + Math.sin(x * 7));
      const rim = gaussian((r - 1) / .029) * (above ? .93 : .5);
      const light = beam * ((near + far) * grain + rim);
      const haze = .27 * gaussian((r - 1.15) / .6) * clamp((r - .96) * 18) +
        .32 * taper * gaussian(plane / .42) + .09 * gaussian(bend / 4) * clamp(r - .87);
      const heat = clamp(light * .49);
      for (let channel = 0; channel < 3; channel++) {
        const tint = violet[channel] * (1 - Math.abs(shift)) +
          (shift < 0 ? blue : rose)[channel] * Math.abs(shift);
        const emission = light * (tint * tint * (1 - heat) + heat) + haze * tint * tint;
        pixels.data[i + channel] = 255 * (1 - Math.exp(-1.25 * emission));
      }
      // Leave empty space transparent so the sky behind the canvas shows through.
      const peak = Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]);
      if (peak) {
        for (let j = i; j < i + 3; j++) pixels.data[j] *= 255 / peak;
        pixels.data[i + 3] = peak;
      }
    }
    surface.putImageData(pixels, 0, 0);
    return texture;
  }

  function drawDisk(g, x, y, r, opacity = 1) {
    if (r < .2 || opacity <= 0) return;
    diskTexture ??= makeDisk();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(g._diskTilt + Math.sin(g._spin * .24) * .09);
    ctx.globalAlpha = opacity;
    // Occlude stars first, then let the foreground stream cross the shadow.
    circle(ctx, 0, 0, r * 1.015, '#000003');
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = opacity * (g.isMouseOver || g.dragging ? 1 : .94 + .04 * Math.sin(g._pulse));
    ctx.drawImage(diskTexture, -4 * r, -2.4 * r, 8 * r, 4.8 * r);

    // Fast inner wisps and slower outer ones trace the inclined disk.
    ctx.lineWidth = Math.max(.55, r * .019);
    ctx.strokeStyle = '#fff1e6';
    for (let i = 0; i < 6; i++) {
      const phase = g._spin * (3.2 - .28 * i) + i * 2.4;
      const position = Math.sin(phase);
      if (Math.cos(phase) <= 0) continue;
      const x = position * (1.7 + .22 * i);
      const y = .17 + .07 * Math.exp(-x * x / 1.96) + (i - 2.5) * .042;
      ctx.globalAlpha = opacity * .42 * .8 * diskFade(Math.abs(x)) * (1 - position * position);
      ctx.beginPath();
      ctx.moveTo((x - .3) * r, (y + .015 * x) * r);
      ctx.lineTo((x + .3) * r, (y - .015 * x) * r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  function glow(g, radius, opacity) {
    const light = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, radius);
    light.addColorStop(0, colors[1]);
    light.addColorStop(1, colors[1] + '00');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = opacity;
    ctx.fillStyle = light;
    ctx.fillRect(g.x - radius, g.y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function drawBridge(g) {
    const other = g.neighbor;
    if (!other || other.destroyed || other._collapsing || g._collapsing) return;
    const size = g.currentRadius + other.currentRadius;
    const strength = smooth((2.2 - g.distanceTo(other) / size) / 1.2);
    if (!strength) return;
    ctx.save();
    ctx.strokeStyle = colors[1];
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(other.x, other.y);
    ctx.globalAlpha = strength * .07;
    ctx.lineWidth = size * .24;
    ctx.stroke();
    ctx.globalAlpha = strength * .22;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawHole(g) {
    if (reduced.matches) return drawDisk(g, g.x, g.y, g.currentRadius);
    const birth = smooth(g.birth / 21);
    if (g._collapsing) {
      const fade = smooth((g.age - 18) / 15);
      drawDisk(g, g.x, g.y, g.currentRadius * birth, 1 - fade);
      if (fade) glow(g, 4 + g.currentRadius, fade * (1 - smooth((g.age - 30) / 4)));
      return;
    }
    const m = g.merge;
    if (!m) return drawDisk(g, g.x, g.y, g.currentRadius * birth);

    // The simulation already has a single body. Ease the two images into
    // its moving center over 36 fixed steps, then let the rim settle.
    const t = smooth(m.age / 36);
    const dx = m.dx * (1 - t), dy = m.dy * (1 - t);
    const pulse = Math.sin(Math.PI * smooth((m.age - 27) / 32));
    const radius = m.start + (g.radius - m.start) * t;
    drawDisk(g, g.x - dx * m.share, g.y - dy * m.share, radius * (1 + .06 * pulse));
    drawDisk(m.other, g.x + dx * (1 - m.share), g.y + dy * (1 - m.share),
      m.other.currentRadius * (1 - t), 1 - t);
    if (pulse > 0) glow(g, radius * 2.5, .1 * pulse);
  }

  // Move each pair about its shared center. Close pairs turn more quickly
  // while losing separation, then combine with their total area preserved.
  function approach(a, b) {
    if (a.dragging || b.dragging || a._collapsing || b._collapsing || b.destroyed) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy), contact = a.radius + b.radius;
    const area = a.radius ** 2 + b.radius ** 2;
    const share = b.radius ** 2 / area;
    if (d < contact * .84) {
      if (!reduced.matches) {
        a.merge = { age: 0, dx, dy, share, start: a.currentRadius * smooth(a.birth / 21), other: b };
        b.merge = null;
      }
      a.x += dx * share;
      a.y += dy * share;
      a.radius = Math.sqrt(area);
      a.gravity = Math.min(a.gravity + b.gravity, 5);
      b.destroyed = true;
      return;
    }
    if (!GravityPoint.interferenceToPoint) return;
    if (!reduced.matches && d < contact * 2.2) a.neighbor = b;
    const pull = Math.sqrt((a.gravity + b.gravity) / .14);
    // Ease into a tighter orbit without changing the field felt by particles.
    const close = 1 / (1 + (d / (contact * 3.2)) ** 2);
    const decay = .4 * Math.min(.045, pull * (.008 + .009 * close));
    const turn = Math.min(.075, pull * .045 * close);
    // Keep the radial contraction independent of the sideways motion.
    const inward = 1 - Math.sqrt((1 - decay) ** 2 - turn ** 2);
    const mx = dx * inward - dy * turn, my = dy * inward + dx * turn;
    a.x += mx * share;
    a.y += my * share;
    b.x -= mx * (1 - share);
    b.y -= my * (1 - share);
  }

  function respawn(p) {
    const vertical = Math.random() < height / (width + height);
    const side = Math.random() < .5 ? 0 : 1;
    p.set(width * (vertical ? side : Math.random()), height * (vertical ? Math.random() : side));
    p._speed.set(p.drift);
    if (vertical) p._speed.x = side ? -.35 : .35;
    else p._speed.y = side ? -.35 : .35;
    p.prevX = undefined;
  }

  function moveParticle(p) {
    if (p.cooldown) {
      if (--p.cooldown) return;
      respawn(p);
    }
    const v = p._speed;
    if (!gravities.length) v.lerp(p.drift, .024);
    for (const g of gravities) {
      const dx = g.x - p.x, dy = g.y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < g.currentRadius ** 2) {
        p.cooldown = 6 + Math.floor(Math.random() * 55);
        return;
      }
      const d = Math.sqrt(d2) || 1;
      const nx = dx / d, ny = dy / d;
      // A softened falloff keeps the acceleration finite at the horizon.
      const force = g.pull / (1 + d2 / g.reach);
      const tangent = ny * v.x - nx * v.y;
      const torque = (Math.sqrt(force * d) * p.orbit - tangent) * Math.min(.04, force * .35);
      v.x += nx * force + ny * torque;
      v.y += ny * force - nx * torque;
    }
    if (breeze.lengthSq() > .001) {
      const d2 = p.distanceToSq(cursor);
      if (d2 < 8100) {
        const weight = .009 * (1 - d2 / 8100) ** 2;
        v.x += breeze.x * weight;
        v.y += breeze.y * weight;
      }
    }
    p.update();
    if (p.x < -12 || p.x > width + 12 || p.y < -12 || p.y > height + 12) respawn(p);
  }

  function step() {
    for (let i = 0; i < gravities.length; i++) {
      const g = gravities[i];
      if (g.destroyed) continue;
      g.neighbor = null;
      for (let j = i + 1; j < gravities.length; j++) approach(g, gravities[j]);
      g.x = Math.max(0, Math.min(width, g.x));
      g.y = Math.max(0, Math.min(height, g.y));
      g.update();
      if (g.merge) {
        const age = ++g.merge.age;
        if (age === 36 && !reduced.matches) {
          ripples.push({x:g.x, y:g.y, radius:g.radius, age:0, opacity:.19});
        }
        if (age >= 59) g.merge = null;
      }
      g.pull = g.gravity * (g._collapsing ? g.currentRadius / g.initialRadius : 1);
      g.reach = (Math.min(width, height) * .36 + g.currentRadius * 3) ** 2;
    }
    for (let i = gravities.length - 1; i >= 0; i--) {
      const g = gravities[i];
      if (!g.destroyed) continue;
      if (g._collapsing && !reduced.matches) ripples.push({x:g.x, y:g.y, radius:g.initialRadius, age:0});
      gravities.splice(i, 1);
      if (!gravities.length) document.body.classList.remove('playing');
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      if (++ripples[i].age > 48) ripples.splice(i, 1);
    }
    breeze.scale(.83);
    for (const p of particles) moveParticle(p);
  }

  function project(p, moving) {
    let x = p.x, y = p.y, visibility = 1;
    for (const g of gravities) {
      const dx = x - g.x, dy = y - g.y, d = (dx * dx + dy * dy) / (g.currentRadius ** 2 + .1);
      if (moving && d < 4) visibility = Math.min(visibility, smooth((d - 1) / 3));
      if (d < 25) {
        const lens = .65 * (1 - d / 25) ** 2 / (1 + d);
        x += dx * lens;
        y += dy * lens;
      }
    }
    if (moving) {
      if (visibility > .2 && gravities.length && p.prevX !== undefined) {
        trails.moveTo(p.prevX, p.prevY);
        trails.lineTo(x, y);
      }
      p.prevX = x;
      p.prevY = y;
    }
    // Only the few particles at a horizon need individual opacity.
    // fillRect leaves the batched star and particle paths intact.
    if (visibility < 1) {
      const r = p.radius * Math.sqrt(visibility);
      ctx.globalAlpha = .92 * visibility;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      return;
    }
    ctx.moveTo(x + p.radius, y);
    ctx.arc(x, y, p.radius, 0, tau);
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    trails.globalCompositeOperation = 'destination-out';
    trails.fillStyle = 'rgba(0,0,0,.17)';
    trails.fillRect(0, 0, width, height);
    trails.globalCompositeOperation = 'lighter';
    trails.beginPath();
    ctx.beginPath();
    for (const star of stars) project(star, false);
    ctx.fillStyle = '#dbe1ff';
    ctx.globalAlpha = .42;
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = '#f3f6ff';
    for (const p of particles) if (!p.cooldown) project(p, true);
    ctx.globalAlpha = 1;
    if (gravities.length) {
      trails.strokeStyle = ink;
      trails.lineWidth = 3;
      trails.globalAlpha = .065;
      trails.stroke();
      trails.globalAlpha = .55;
      trails.lineWidth = .85;
      trails.stroke();
      trails.globalAlpha = 1;
    }
    ctx.drawImage(trails.canvas, 0, 0, width, height);
    ctx.globalAlpha = gravities.length ? .92 : .68;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (!reduced.matches) for (const g of gravities) drawBridge(g);
    for (const g of gravities) drawHole(g);
    for (const ripple of ripples) {
      const t = ripple.age / 48;
      ring(ripple.x, ripple.y, ripple.radius * (1 + 2.4 * t), colors[1], (ripple.opacity ?? .32) * (1 - t) ** 2);
    }
    if (keyboard) ring(cursor.x, cursor.y, 13, '#fff', .9);
    ctx.globalAlpha = 1;
  }

  // Fixed simulation steps keep the original pull and damping on high-refresh displays.
  function animate(now) {
    const dt = now - (lastTime || now);
    // Adjust pixel density only after sustained slow or fast frames.
    if (mobile.matches && dt > 0) {
      slowFrames = dt > 23 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      fastFrames = dt < 19 ? fastFrames + 1 : 0;
      if ((slowFrames >= 35 && resolution > 1) || (fastFrames >= 360 && resolution < 1.5)) {
        resolution += slowFrames >= 35 ? -.25 : .25;
        slowFrames = fastFrames = 0;
        resize();
      }
    }
    elapsed += Math.min(60, dt);
    lastTime = now;
    if (elapsed >= 1000 / 60) {
      while (elapsed >= 1000 / 60) {
        step();
        elapsed -= 1000 / 60;
      }
      draw();
    }
    frame = requestAnimationFrame(animate);
  }
  function icon(button, name, label) {
    button.firstElementChild.className = 'bi bi-' + name;
    button.title = label;
    button.setAttribute('aria-label', label);
  }
  function playback() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    icon(byId('pause'), paused ? 'play-fill' : 'pause-fill', paused ? 'Resume' : 'Pause');
    const running = !paused && !document.hidden;
    if (running) frame = requestAnimationFrame(animate);
  }
  function notify(text) {
    clearTimeout(statusTimer);
    byId('status').textContent = text;
    statusTimer = setTimeout(() => { byId('status').textContent = ''; }, 1500);
  }
  function wake() {
    clearTimeout(idleTimer);
    document.body.classList.remove('idle');
    if (!paused && !dialog.open) idleTimer = setTimeout(() => document.body.classList.add('idle'), 4500);
  }
  function begin() {
    clearTimeout(introTimer);
    document.body.classList.add('started');
  }
  function togglePause() {
    begin();
    paused = !paused;
    playback();
    notify(paused ? 'Paused' : 'Resumed');
    wake();
  }

  function hit(point) {
    return gravities.findLast(g => !g._collapsing && g.distanceTo(point) <= Math.max(g.radius, 22));
  }
  function grab(point) {
    begin();
    document.body.classList.add('playing');
    held = hit(point);
    if (!held) {
      held = new GravityPoint(point.x, point.y, size.valueAsNumber);
      if (!paused && !reduced.matches) held.birth = 0;
      gravities.push(held);
      if (!reduced.matches && !paused) ripples.push({x:held.x, y:held.y, radius:held.radius, age:0});
    }
    held.startDrag(point);
    if (paused) draw();
  }
  function release() {
    held?.endDrag();
    held = null;
    pointer = null;
  }
  function collapse(g) {
    if (!g || g.destroyed || !gravities.includes(g)) return;
    if (paused) {
      gravities.splice(gravities.indexOf(g), 1);
      if (!gravities.length) document.body.classList.remove('playing');
      draw();
    } else g.collapse();
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    keyboard = false;
    release();
    cursor.set(e.clientX, e.clientY);
    const target = hit(cursor);
    // A fast second press may be the start of a drag. Decide on release.
    const secondTap = target && target === lastTap?.target && e.timeStamp - lastTap.time < 350;
    lastTap = null;
    canvas.setPointerCapture(e.pointerId);
    pointer = { id:e.pointerId, x:e.clientX, y:e.clientY, secondTap };
    grab(cursor);
  });
  canvas.addEventListener('pointermove', e => {
    if (!e.isPrimary || keyboard) return;
    if (!paused && !reduced.matches) {
      breeze.set(e.clientX - cursor.x, e.clientY - cursor.y);
      if (breeze.lengthSq() > 144) breeze.normalize().scale(12);
    }
    cursor.set(e.clientX, e.clientY);
    if (pointer?.id === e.pointerId && held) {
      if (cursor.distanceTo(pointer) >= 8) pointer.moved = true;
      if (!reduced.matches && !paused && cursor.distanceToSq(held) > 4) {
        trails.save();
        trails.strokeStyle = colors[1] + '22';
        trails.lineWidth = held.currentRadius * .9;
        trails.lineCap = 'round';
        trails.beginPath();
        trails.moveTo(held.x, held.y);
        held.drag(cursor);
        trails.lineTo(held.x, held.y);
        trails.stroke();
        trails.restore();
      } else held.drag(cursor);
      if (paused) draw();
    } else if (e.pointerType === 'mouse') {
      const target = hit(cursor);
      for (const g of gravities) g.isMouseOver = g === target;
      canvas.style.cursor = target ? 'grab' : 'crosshair';
    }
  });
  canvas.addEventListener('pointerup', e => {
    if (pointer?.id !== e.pointerId) return;
    const stationary = !pointer.moved && cursor.distanceTo(pointer) < 8;
    const shouldCollapse = stationary && pointer.secondTap;
    const target = held;
    release();
    if (shouldCollapse) collapse(target);
    else if (stationary) lastTap = { target, time:e.timeStamp };
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (pointer?.id === e.pointerId) release();
  });
  canvas.addEventListener('blur', () => {
    keyboard = false;
    release();
    if (paused) draw();
  });
  canvas.addEventListener('keydown', e => {
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Delete','Backspace',' '].includes(e.key)) return;
    e.preventDefault();
    if (e.key === ' ') return togglePause();
    if (!keyboard) cursor.set(width / 2, height / 2);
    keyboard = true;
    const move = e.shiftKey ? 40 : 12;
    if (e.key === 'ArrowUp') cursor.y = Math.max(0, cursor.y - move);
    if (e.key === 'ArrowDown') cursor.y = Math.min(height, cursor.y + move);
    if (e.key === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - move);
    if (e.key === 'ArrowRight') cursor.x = Math.min(width, cursor.x + move);
    if (e.key === 'Enter' && !e.repeat) held ? release() : grab(cursor);
    if (e.key === 'Delete' || e.key === 'Backspace') {
      release();
      collapse(hit(cursor));
    }
    held?.drag(cursor);
    if (paused) draw();
  });

  function clearTrails() {
    trails.clearRect(0, 0, width, height);
    for (const p of particles) p.prevX = undefined;
  }

  function reset() {
    release();
    lastTap = null;
    gravities.length = ripples.length = particles.length = 0;
    document.body.classList.remove('playing');
    setParticles();
    clearTrails();
    draw();
  }

  function theme(name) {
    colors = themes[name];
    diskTexture = null;
    colors.forEach((color, i) => document.documentElement.style.setProperty(['--a','--b','--c'][i], color));
    for (const button of byId('palette').children) {
      button.setAttribute('aria-pressed', String(button.textContent === name));
    }
    clearTrails();
    paintSky();
    draw();
  }

  for (const [name, stops] of Object.entries(themes)) {
    const button = document.createElement('button');
    button.className = 'swatch';
    button.textContent = name;
    button.style.setProperty('--sample', 'linear-gradient(100deg,' + stops.join(',') + ')');
    button.setAttribute('aria-pressed', String(name === 'Signature'));
    button.addEventListener('click', () => theme(name));
    byId('palette').append(button);
  }

  function refreshRanges() {
    for (const input of ranges) {
      const value = input.valueAsNumber;
      const progress = (value - input.min) / (input.max - input.min);
      input.style.setProperty('--progress', progress * 100 + '%');
      document.querySelector('output[for="' + input.id + '"]').value =
        input === strength ? value.toFixed(2) : value + (input === count ? '' : ' px');
    }
  }

  function configure() {
    GravityPoint.prototype.gravity = strength.valueAsNumber;
    GravityPoint.RADIUS_LIMIT = limit.valueAsNumber;
    GravityPoint.interferenceToPoint = byId('interact').checked;
    setParticles();
    refreshRanges();
    if (paused) draw();
  }
  byId('settings').addEventListener('input', e => {
    if (e.target === size) limit.value = Math.max(limit.valueAsNumber, size.valueAsNumber);
    if (e.target === limit) size.value = Math.min(size.valueAsNumber, limit.valueAsNumber);
    for (const g of gravities) {
      if (e.target === strength) g.gravity = strength.valueAsNumber;
      if (e.target === size) g.currentRadius = g.radius = size.valueAsNumber;
    }
    configure();
  });
  function adapt() {
    const touch = mobile.matches;
    count.max = touch ? 1000 : 3000;
    const defaults = touch ? [180, .06, 12, 60] : [500, .07, 15, 80];
    ranges.forEach((input, i) => {
      if (input.value === input.defaultValue) input.value = defaults[i];
      input.defaultValue = defaults[i];
    });
    limit.value = Math.max(limit.valueAsNumber, size.valueAsNumber);
    document.querySelector('.hint span').textContent = touch ? 'Tap anywhere to begin' : 'Click anywhere to begin';
    document.querySelector('.hint i').className = touch ? 'bi bi-hand-index' : 'bi bi-mouse';
    byId('create-label').textContent = touch ? 'Tap' : 'Click';
    byId('collapse-label').textContent = touch ? 'Double-tap' : 'Double-click';
    configure();
    playback();
  }
  byId('defaults').addEventListener('click', () => {
    ranges.forEach(input => { input.value = input.defaultValue; });
    byId('interact').checked = true;
    configure();
    reset();
    theme('Signature');
    dialog.close();
    notify('Defaults restored');
  });
  byId('reset').addEventListener('click', () => {
    begin();
    reset();
    notify('Simulation reset');
  });
  byId('pause').addEventListener('click', togglePause);
  for (const button of document.querySelectorAll('[data-panel]')) {
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => {
      begin();
      for (const panel of dialog.querySelectorAll('section')) panel.hidden = panel.id !== button.dataset.panel;
      byId('panel-title').textContent = button.title;
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  }
  byId('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', wake);
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  const fullscreen = byId('fullscreen');
  // Embedded browsers and some phones can only use the available viewport.
  let nativeFullscreen = Boolean(document.fullscreenEnabled);
  function immersive(active) {
    document.body.classList.toggle('immersive', active);
    const mode = nativeFullscreen ? 'fullscreen' : 'focus mode';
    icon(fullscreen, active ? 'fullscreen-exit' : 'arrows-fullscreen', (active ? 'Exit ' : 'Enter ') + mode);
    wake();
  }
  fullscreen.hidden = false;
  immersive(false);
  fullscreen.addEventListener('click', async () => {
    begin();
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (document.body.classList.contains('immersive')) {
      immersive(false);
    } else {
      if (nativeFullscreen) {
        try {
          await document.documentElement.requestFullscreen();
          return;
        } catch {
          nativeFullscreen = false;
        }
      }
      immersive(true);
      notify('Focus mode');
    }
  });
  document.addEventListener('fullscreenchange', () => immersive(Boolean(document.fullscreenElement)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !dialog.open && !document.fullscreenElement) immersive(false);
  });

  window.addEventListener('resize', resize);
  mobile.addEventListener('change', adapt);
  reduced.addEventListener('change', () => {
    if (reduced.matches) paused = true;
    playback();
  });
  document.addEventListener('visibilitychange', playback);
  for (const event of ['pointerdown', 'pointermove', 'keydown']) {
    document.addEventListener(event, wake, { passive:true });
  }

  resize();
  adapt();
  draw();
  wake();
  if (!reduced.matches) introTimer = setTimeout(begin, 6500);
})();
