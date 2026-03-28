import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'

const CHENNAI = [13.0827, 80.2707]

const severityColor = (severity) => {
  switch (severity) {
    case 'critical':
      return '#ef4444'
    case 'high':
      return '#f97316'
    case 'medium':
      return '#eab308'
    default:
      return '#22c55e'
  }
}

const markerIcon = (severity) =>
  L.divIcon({
    className: '',
    html: `<div style="
      width: 14px;
      height: 14px;
      border-radius: 9999px;
      background: ${severityColor(severity)};
      box-shadow: 0 0 0 4px rgba(255,255,255,0.12), 0 10px 24px rgba(0,0,0,0.35);
      border: 1px solid rgba(0,0,0,0.25);
    "></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    popupAnchor: [0, -8],
  })

export default function MapView({ alerts = [], className }) {
  return (
    <div className={className}>
      <MapContainer center={CHENNAI} zoom={12} scrollWheelZoom className="h-full w-full rounded-2xl">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {alerts
          .filter((a) => a?.sensor?.location?.coordinates?.lat && a?.sensor?.location?.coordinates?.lng)
          .map((alert) => {
            const lat = alert.sensor.location.coordinates.lat
            const lng = alert.sensor.location.coordinates.lng
            return (
              <Marker key={alert._id || alert.id} position={[lat, lng]} icon={markerIcon(alert.severity)}>
                <Popup>
                  <div className="text-sm">
                    <div className="font-semibold">{alert.title}</div>
                    <div className="text-xs opacity-80">Ward {alert.wardNumber}</div>
                    <div className="mt-2">{alert.message}</div>
                    <div className="mt-2 text-xs opacity-80">
                      Severity: {alert.severity} • Status: {alert.status}
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}
      </MapContainer>
    </div>
  )
}

