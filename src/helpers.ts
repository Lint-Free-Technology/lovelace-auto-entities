import { debounce } from "./helpers/debounce";
import { HassObject } from "./types";

export const loadHaForm = async () => {
  if (customElements.get("ha-form")) return;

  const helpers = await (window as any).loadCardHelpers?.();
  if (!helpers) return;
  const card = await helpers.createCardElement({ type: "entity" });
  if (!card) return;
  await card.getConfigElement();
};

export const compare_deep = (a: any, b: any) => {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (!(a instanceof Object && b instanceof Object)) return false;
  for (const x in a) {
    if (!a.hasOwnProperty(x)) continue;
    if (!b.hasOwnProperty(x)) return false;
    if (a[x] === b[x]) continue;
    if (typeof a[x] !== "object") return false;
    if (!compare_deep(a[x], b[x])) return false;
  }
  for (const x in b) {
    if (!b.hasOwnProperty(x)) continue;
    if (!a.hasOwnProperty(x)) return false;
  }
  return true;
};

(window as any).autoEntities_cache = (window as any).autoEntities_cache ?? {};
const cache = (window as any).autoEntities_cache;
// Cache a pending request, but drop it again if it rejects (e.g. ERR_CONNECTION_LOST
// when the websocket drops mid-request), so the next call fetches it again instead
// of every later update failing on the cached rejection.
function cached(store: Record<string, any>, key: string, fetch: () => Promise<any>): Promise<any> {
  if (store[key] == null) {
    const request = fetch().catch((err) => {
      if (store[key] === request) store[key] = null;
      throw err;
    });
    store[key] = request;
  }
  return store[key];
}

export function getAreas(hass: HassObject) {
  cache.areas_subscription = cache.areas_subscription ?? cacheSubscription(hass, "area", "areas");
  return cached(cache, "areas", () => cacheByProperty(hass, "area", "area_id"));
}
export function getFloors(hass: HassObject) {
  cache.floors_subscription = cache.floors_subscription ?? cacheSubscription(hass, "floor", "floors");
  return cached(cache, "floors", () => cacheByProperty(hass, "floor", "floor_id"));
}
export function getDevices(hass: HassObject) {
  cache.devices_subscription = cache.devices_subscription ?? cacheSubscription(hass, "device", "devices");
  return cached(cache, "devices", () => cacheByProperty(hass, "device", "id"));
}
export function getEntities(hass: HassObject) {
  cache.entities_subscription = cache.entities_subscription ?? cacheSubscription(hass, "entity", "entities");
  return cached(cache, "entities", () => cacheByProperty(hass, "entity", "entity_id"));
}
export function getLabels(hass: HassObject) {
  cache.labels_subscription = cache.labels_subscription ?? cacheSubscription(hass, "label", "labels");
  return cached(cache, "labels", () => cacheByProperty(hass, "label", "label_id"));
}

export function getConfigEntries(hass: HassObject, filterType?: string, filterValue?: any) {
  const cacheKey = `config_entries_${filterType ?? "all"}_${String(filterValue)}`;
  cache.config_entries = cache.config_entries ?? {};
  return cached(cache.config_entries, cacheKey, () =>
    cacheConfigEntries(hass, "entry_id", filterType, filterValue),
  );
}

function cacheByProperty<T>(
  hass: HassObject,
  type: string,
  property: keyof T,
): Promise<Record<string, T>> {
  return hass.callWS({ type: `config/${type}_registry/list` }).then((items: T[]) => {
    return items.reduce((acc, item) => {
      const key = item[property];
      if (typeof key === "string" || typeof key === "number") {
        acc[String(key)] = item;
      }
      return acc;
    }, {} as Record<string, T>);
  });
}

function cacheConfigEntries<T>(
  hass: HassObject,
  property: keyof T,
  filter_type?: string,
  filter_value?: any,
): Promise<Record<string, T>> {
  const params: any = {};
  if (filter_type !== undefined) {
    params[filter_type] = filter_value;
  }
  return hass.callWS({ type: `config_entries/get`, ...params }).then((items: T[]) => {
    return items.reduce((acc, item) => {
      const key = item[property];
      if (typeof key === "string" || typeof key === "number") {
        acc[String(key)] = item;
      }
      return acc;
    }, {} as Record<string, T>);
  });
}
    
function cacheSubscription<T>(
  hass: HassObject,
  type: string,
  cacheKey: string,
) {
  return hass.connection.subscribeEvents(
    debounce(
      (event) => {
        cache[cacheKey] = null;
        document.dispatchEvent(new CustomEvent("auto-entities-update"));
      },
      500,
      true
    ),
    `${type}_registry_updated`
  );
}

export const capitalizeFirstLetter = (str: string, locale?: string | string[]) => {
  if (!str) return str;
  const [first, ...rest] = str;
  return [first.toLocaleUpperCase(locale), ...rest].join("");
};

// Debugging helper
// (window as any).AutoEntities = {
//   getAreas,
//   getDevices,
//   getEntities,
//   getLabels,
//   getFloors,
// };
