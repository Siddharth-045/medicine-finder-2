import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Pharmacy } from '../types';

interface LeafletMapProps {
  pharmacies: Pharmacy[];
  userLocation?: { lat: number; lng: number } | null;
  selectedPharmacyId?: number | null;
  onSelectPharmacy?: (pharmacy: Pharmacy) => void;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
}

function createPharmacyIcon(isSelected: boolean): L.DivIcon {
  const fill = isSelected ? '#0369a1' : '#0284c7';
  const ring = isSelected ? '#bae6fd' : '#ffffff';
  return L.divIcon({
    className: 'custom-pharmacy-pin',
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:${fill};border:3px solid ${ring};box-shadow:0 4px 10px rgba(15,23,42,0.25);display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:15px;">+</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
}

function createUserIcon(): L.DivIcon {
  return L.divIcon({
    className: 'custom-user-pin',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#16a34a;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.3);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export function LeafletMap({
  pharmacies,
  userLocation = null,
  selectedPharmacyId = null,
  onSelectPharmacy,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
  heightClass = 'h-[420px]',
}: LeafletMapProps) {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapElRef.current || mapInstanceRef.current) return;

    const initialCenter: [number, number] = pickedCoords
      ? [pickedCoords.lat, pickedCoords.lng]
      : userLocation
      ? [userLocation.lat, userLocation.lng]
      : [18.5284, 73.8419];

    const map = L.map(mapElRef.current, {
      center: initialCenter,
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !pickerMode || !onPickCoords) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      onPickCoords({
        lat: Math.round(e.latlng.lat * 1000000) / 1000000,
        lng: Math.round(e.latlng.lng * 1000000) / 1000000,
      });
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickerMode, onPickCoords]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    if (userLocation) {
      const uMarker = L.marker([userLocation.lat, userLocation.lng], { icon: createUserIcon() });
      uMarker.bindPopup('<strong>Your Current Location</strong>');
      uMarker.addTo(layer);
      bounds.push([userLocation.lat, userLocation.lng]);
    }

    if (pickerMode && pickedCoords) {
      const pMarker = L.marker([pickedCoords.lat, pickedCoords.lng], { icon: createPharmacyIcon(true) });
      pMarker.bindPopup(
        `<strong>Selected Pharmacy Location</strong><br/>Lat: ${pickedCoords.lat}, Lng: ${pickedCoords.lng}`
      );
      pMarker.addTo(layer);
      bounds.push([pickedCoords.lat, pickedCoords.lng]);
    }

    pharmacies.forEach((ph) => {
      const marker = L.marker([ph.latitude, ph.longitude], {
        icon: createPharmacyIcon(ph.id === selectedPharmacyId),
      });

      const distText =
        ph.distance_km !== null && ph.distance_km !== undefined
          ? `<div style="font-size:12px;color:#0369a1;font-weight:600;margin-top:4px;">${ph.distance_km.toFixed(2)} km away</div>`
          : '';

      const osmDirectionsUrl = `https://www.openstreetmap.org/directions?to=${ph.latitude}%2C${ph.longitude}`;
      const safeName = ph.name.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeAddr = `${ph.address}, ${ph.city} ${ph.pin_code}`.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safePhone = ph.phone.replace(/</g, '&lt;').replace(/>/g, '&gt;');

      marker.bindPopup(
        `<div style="min-width:210px;font-family:system-ui,sans-serif;">
          <div style="font-weight:700;font-size:14px;color:#0f172a;">${safeName}</div>
          <div style="font-size:12px;color:#475569;margin-top:3px;">${safeAddr}</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">Phone: ${safePhone}</div>
          ${distText}
          <div style="margin-top:8px;">
            <a href="${osmDirectionsUrl}" target="_blank" rel="noreferrer" style="font-size:12px;font-weight:600;color:#0284c7;text-decoration:none;">OpenStreetMap Directions →</a>
          </div>
        </div>`
      );

      marker.on('click', () => {
        if (onSelectPharmacy) onSelectPharmacy(ph);
      });

      marker.addTo(layer);
      bounds.push([ph.latitude, ph.longitude]);
    });

    if (selectedPharmacyId) {
      const sel = pharmacies.find((p) => p.id === selectedPharmacyId);
      if (sel) {
        map.setView([sel.latitude, sel.longitude], 14, { animate: true });
        return;
      }
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    }
  }, [pharmacies, userLocation, selectedPharmacyId, pickerMode, pickedCoords, onSelectPharmacy]);

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative`}>
      <div ref={mapElRef} className="w-full h-full" />
    </div>
  );
}
