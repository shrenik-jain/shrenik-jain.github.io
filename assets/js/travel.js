(() => {
  const countries = { us: 'United States', in: 'India' };
  // Sample journal. Each caption corresponds to assets/img/travel/{id}-{number}.jpg.
  const places = [
    { id: 'san-francisco', name: 'San Francisco', region: 'California', country: 'us', point: [37.81, -122.48],
      photos: ['The Golden Gate Bridge from the Marin headlands.', 'Evening light over the Golden Gate Strait.'] },
    { id: 'jaipur', name: 'Jaipur', region: 'Rajasthan', country: 'in', point: [26.92, 75.83],
      photos: ['A busy afternoon beneath the windows of Hawa Mahal.', 'Sunlit sandstone walls at Amber Fort.'] },
    { id: 'yosemite', name: 'Yosemite', region: 'California', country: 'us', point: [37.74, -119.59],
      photos: ['The still waters of the Merced River in Yosemite Valley.', 'Half Dome above the meadow in the last light of the day.'] },
    { id: 'agra', name: 'Agra', region: 'Uttar Pradesh', country: 'in', point: [27.18, 78.04],
      photos: ['The Taj Mahal framed by the trees of the garden.', 'The Taj Mahal reflected in the Yamuna at dusk.'] },
    { id: 'new-york', name: 'New York City', region: 'New York', country: 'us', point: [40.75, -73.99],
      photos: ['Sunset behind the Empire State Building.', 'Looking up at the billboards of Times Square.'] },
    { id: 'mumbai', name: 'Mumbai', region: 'Maharashtra', country: 'in', point: [18.93, 72.84],
      photos: ['The Gateway of India under a pink evening sky.', 'The streets of South Mumbai after the rain.'] }
  ];

  const image = (place, i = 0) => 'assets/img/travel/' + place.id + '-' + (i + 1) + '.jpg';
  const viewer = document.querySelector('.travel-viewer');
  const photo = viewer.querySelector('img');
  const controls = viewer.querySelector('.photo-controls');
  let selected, index, touch;
  function showPhoto(i) {
    const total = selected.photos.length;
    index = (i + total) % total;
    photo.src = image(selected, index);
    photo.alt = selected.photos[index];
    viewer.querySelector('.travel-note').textContent = photo.alt;
    controls.hidden = total < 2;
    controls.querySelector('span').textContent = (index + 1) + ' / ' + total;
  }
  function open(place) {
    selected = place;
    viewer.querySelector('#place-name').textContent = place.name;
    viewer.querySelector('#place-region').textContent = place.region + ', ' + countries[place.country];
    showPhoto(0);
    viewer.showModal();
  }
  viewer.querySelector('.viewer-close').onclick = () => viewer.close();
  viewer.onclick = e => {
    if (e.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) viewer.close();
  };
  controls.firstElementChild.onclick = () => showPhoto(index - 1);
  controls.lastElementChild.onclick = () => showPhoto(index + 1);
  viewer.onkeydown = e => {
    if (e.key === 'ArrowLeft') showPhoto(index - 1);
    if (e.key === 'ArrowRight') showPhoto(index + 1);
  };
  photo.ontouchstart = e => { touch = e.touches.length === 1 ? e.touches[0] : null; };
  photo.ontouchend = e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy))) showPhoto(index + (dx < 0 ? 1 : -1));
    touch = null;
  };

  const grid = document.querySelector('#travel-places');
  const cards = new Map();
  for (const place of places) {
    const card = document.createElement('button');
    const cover = new Image();
    cover.loading = 'lazy';
    cover.alt = '';
    cover.src = image(place);
    const name = document.createElement('strong');
    name.textContent = place.name;
    const region = document.createElement('span');
    region.textContent = place.region;
    card.append(cover, name, region);
    card.onclick = () => open(place);
    cards.set(place, card);
    grid.append(card);
  }

  const map = L.map('travel-map', {
    zoomControl: false, scrollWheelZoom: false, zoomSnap: 0, zoomDelta: 1,
    maxZoom: 8, preferCanvas: true, maxBounds: [[-84,-180],[84,180]],
    maxBoundsViscosity: 1, attributionControl: false
  });
  const atlas = window.travelAtlas;
  const world = topojson.feature(atlas, atlas.objects.countries);
  delete window.travelAtlas;
  const states = window.travelStates;
  delete window.travelStates;
  const pins = L.layerGroup().addTo(map);
  const boundaries = L.layerGroup().addTo(map);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const back = document.querySelector('.map-back');
  const stateRenderer = L.svg();
  const [plus, minus, reset] = document.querySelectorAll('.map-tools button');
  const countryIds = { '840': 'us', '356': 'in' };
  const centers = { us: [39, -99], in: [22, 79] };
  const bounds = {
    all: [[-49,-157],[69,142]],
    us: [[24,-125],[50,-66]],
    in: [[7,68],[37,98]]
  };
  let active = 'all', region = null, regionBounds;
  const base = { color: '#35394b', weight: .75, fillColor: '#1b1e2c', fillOpacity: 1 };
  const highlight = { color: '#839ff0', weight: 1, fillColor: '#354b83', fillOpacity: 1 };
  const land = L.geoJSON(world, {
    interactive: false,
    style: feature => {
      const visited = countryIds[feature.id];
      return { ...(visited && active === 'all' ? highlight : base), interactive: Boolean(visited) && active === 'all' };
    },
    onEachFeature(feature, layer) {
      const id = countryIds[feature.id];
      if (!id) return;
      layer.on('click', () => { if (active === 'all') select(id); });
      layer.on('mouseover', () => { if (active === 'all') layer.setStyle({ fillColor: '#4765a3' }); });
      layer.on('mouseout', () => land.resetStyle(layer));
    }
  });

  function frame(animate = true) {
    map.stop();
    const area = regionBounds || L.latLngBounds(bounds[active]);
    const zoom = map.getBoundsZoom(area, false, L.point(58, 80));
    const center = map.unproject(map.project(area.getNorthEast(), zoom)
      .add(map.project(area.getSouthWest(), zoom)).divideBy(2), zoom);
    // Keep southern destinations above the floating map controls.
    if (region) {
      const shifted = map.project(center, zoom).add([0, 20]);
      center.lat = map.unproject(shifted, zoom).lat;
    }
    if (animate && !motion.matches && (!center.equals(map.getCenter()) || zoom !== map.getZoom())) {
      map.flyTo(center, zoom, { duration: .72 });
    } else map.setView(center, zoom, { animate: false });
  }

  function marker(point, name, position, action) {
    const icon = L.divIcon({ className: 'travel-pin ' + position, iconSize: [44,44], html:'<i></i>' });
    const pin = L.marker(point, { icon, riseOnHover: true, autoPanOnFocus: false }).addTo(pins);
    const element = pin.getElement();
    element.setAttribute('aria-label', name);
    const label = document.createElement('span');
    label.textContent = name;
    element.append(label);
    element.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        action();
      }
    };
    pin.on('click', action);
    return pin;
  }

  function showStates(visible) {
    const visited = new Set(visible.map(place => place.region));
    L.geoJSON(topojson.feature(states, states.objects[active]), {
      renderer: stateRenderer,
      style: feature => visited.has(feature.properties.name) ? highlight :
        { ...base, color: '#505972', fillColor: '#23293b', interactive: false },
      onEachFeature(feature, layer) {
        const name = feature.properties.name;
        if (name === region) regionBounds = layer.getBounds();
        if (region || !visited.has(name)) return;
        if (matchMedia('(hover: hover)').matches) {
          layer.bindTooltip(name, { sticky: true, className: 'state-tip' });
        }
        const zoom = () => select(active, name);
        layer.on('click', zoom);
        layer.on('add', () => {
          const path = layer.getElement();
          path.setAttribute('tabindex', '0');
          path.setAttribute('role', 'button');
          path.setAttribute('aria-label', 'Zoom to ' + name);
          path.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              zoom();
              back.focus({ preventScroll: true });
            }
          };
        });
      }
    }).addTo(boundaries);
    for (const place of visible) {
      // Offset the labels on close pairs without shifting the geographic dots.
      const position = { 'san-francisco': 'above west', 'new-york': 'east', agra: 'above' }[place.id] || '';
      const pin = marker(place.point, place.name, position, () => open(place));
      if (matchMedia('(hover: hover)').matches) {
        const label = document.createElement('div');
        const thumb = new Image();
        thumb.src = image(place);
        thumb.alt = '';
        label.append(thumb, place.region);
        pin.bindTooltip(label, { className: 'place-tip', direction: 'auto', offset: [16,0] });
      }
    }
  }

  function select(country, state = null, animate = true) {
    active = country;
    region = state;
    regionBounds = null;
    const visible = places.filter(place => country === 'all' ||
      (country === place.country && (!region || region === place.region)));
    for (const [place, card] of cards) card.hidden = !visible.includes(place);
    const count = visible.reduce((sum, place) => sum + place.photos.length, 0);
    const label = region || countries[country];
    document.querySelector('#travel-count').textContent = [
      label, visible.length + (visible.length === 1 ? ' place' : ' places'), count + (count === 1 ? ' photo' : ' photos')
    ].filter(Boolean).join(' · ');
    back.hidden = country === 'all';
    back.querySelector('span').textContent = region ? countries[country] : 'World';
    grid.classList.toggle('single-place', visible.length === 1);
    map.getContainer().classList.toggle('country-view', country !== 'all' && !region);
    pins.clearLayers();
    boundaries.clearLayers();
    land.resetStyle();
    if (country === 'all') {
      for (const id of new Set(places.map(place => place.country))) {
        marker(centers[id], countries[id], 'country', () => select(id));
      }
    } else showStates(visible);
    frame(animate);
  }

  function resize() {
    map.setMinZoom(Math.log2(map.getSize().x / 256));
    frame(false);
  }
  back.onclick = () => select(region ? active : 'all');
  plus.onclick = () => map.zoomIn(1, { animate: !motion.matches });
  minus.onclick = () => map.zoomOut(1, { animate: !motion.matches });
  reset.onclick = () => frame();
  resize();
  land.addTo(map);
  map.on('zoomend', () => {
    plus.disabled = map.getZoom() >= map.getMaxZoom();
    minus.disabled = map.getZoom() <= map.getMinZoom();
  });
  map.on('resize', resize);
  select('all', null, false);
})();
