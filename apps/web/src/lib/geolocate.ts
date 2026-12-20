/**
 * Lê a posição do usuário com fallback.
 * 1) tenta alta precisão (GPS) por pouco tempo;
 * 2) se der timeout/indisponível (comum em desktop sem GPS), tenta de novo com
 *    localização por rede/Wi‑Fi, que é rápida e suficiente para o mapa.
 * Só repassa o erro de imediato quando a permissão foi negada.
 */
export function getPositionWithFallback(
	onSuccess: (position: GeolocationPosition) => void,
	onError: (error: GeolocationPositionError) => void,
	maximumAge = 0,
) {
	navigator.geolocation.getCurrentPosition(
		onSuccess,
		(error) => {
			if (error.code === 1) { onError(error); return; }
			navigator.geolocation.getCurrentPosition(onSuccess, onError, { enableHighAccuracy: false, timeout: 15000, maximumAge });
		},
		{ enableHighAccuracy: true, timeout: 8000, maximumAge },
	);
}

export function geolocationErrorMessage(error: GeolocationPositionError): string {
	if (error.code === 1) return 'Permissão de localização negada. Libere o acesso nas configurações do site e toque em recentralizar.';
	if (error.code === 3) return 'Sem resposta de localização. Verifique se a localização do dispositivo está ativada e toque em recentralizar.';
	return 'Não foi possível determinar sua posição agora. Confira o GPS/Wi‑Fi do aparelho ou use a busca por endereço.';
}

export function acceptPosition(previous: GeolocationCoordinates | null, last: number, next: GeolocationCoordinates, timestamp: number) {
	if (timestamp < last || ![next.latitude, next.longitude, next.accuracy].every(Number.isFinite)) return false;
	// Ignore a coarse network estimate shortly after a more precise device fix.
	return !previous || timestamp - last > 30000 || next.accuracy <= Math.max(150, previous.accuracy * 1.5);
}
