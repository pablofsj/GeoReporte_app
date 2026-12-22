import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of, retry, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import type { LocationEnrichment, ReportWeather } from '../models/report.model';
import { weatherDescription } from '../utils/report.utils';

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  suburb?: string;
  neighbourhood?: string;
  municipality?: string;
  city?: string;
  town?: string;
  village?: string;
  state?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
}

export function formatNominatimAddress(response: NominatimResponse): string | null {
  const address = response.address;
  if (address) {
    const street = address.road ?? address.pedestrian;
    const district =
      address.suburb ?? address.neighbourhood ?? address.municipality ?? address.city ?? address.town ?? address.village;
    const parts = [street, district, address.state].filter(
      (part): part is string => Boolean(part && part.trim()),
    );
    if (parts.length > 0) {
      return Array.from(new Set(parts)).slice(0, 3).join(', ');
    }
  }
  if (response.display_name) {
    return response.display_name.split(',').slice(0, 3).join(',').trim();
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class EnrichmentService {
  private readonly http = inject(HttpClient);

  reverseGeocode(latitude: number, longitude: number): Observable<string | null> {
    const params = new HttpParams()
      .set('format', 'jsonv2')
      .set('lat', latitude.toFixed(6))
      .set('lon', longitude.toFixed(6))
      .set('zoom', '18')
      .set('addressdetails', '1');
    return this.http
      .get<NominatimResponse>(environment.nominatimUrl, { params })
      .pipe(
        timeout(6000),
        retry({ count: 1, delay: 500 }),
        map((response) => formatNominatimAddress(response)),
        catchError(() => of(null)),
      );
  }

  getWeather(latitude: number, longitude: number): Observable<ReportWeather | null> {
    const params = new HttpParams()
      .set('latitude', latitude.toFixed(4))
      .set('longitude', longitude.toFixed(4))
      .set('current', 'temperature_2m,weather_code')
      .set('timezone', 'auto');
    return this.http.get<OpenMeteoResponse>(environment.weatherUrl, { params }).pipe(
      timeout(6000),
      retry({ count: 1, delay: 500 }),
      map((response) => {
        const temperature = response.current?.temperature_2m;
        const code = response.current?.weather_code;
        if (temperature === undefined || code === undefined) {
          return null;
        }
        return {
          temperature: Math.round(temperature),
          code,
          condition: weatherDescription(code),
        };
      }),
      catchError(() => of(null)),
    );
  }

  enrich(latitude: number, longitude: number): Observable<LocationEnrichment> {
    return forkJoin({
      address: this.reverseGeocode(latitude, longitude),
      weather: this.getWeather(latitude, longitude),
    });
  }
}
