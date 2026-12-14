'use client';

const CUSTOMER_STORAGE_KEY = 'shohoz_mart_customer_info_v1';

export function loadSavedCustomerInfo() {
  if (typeof window === 'undefined') {
    return {
      name: '',
      phone: '',
      district: 'Mymensingh',
      area: '',
      areaName: '',
      address: '',
      roadDetails: '',
    };
  }
  try {
    const raw = window.localStorage.getItem(CUSTOMER_STORAGE_KEY);
    if (!raw) {
      return {
        name: '',
        phone: '',
        district: 'Mymensingh',
        area: '',
        areaName: '',
        address: '',
        roadDetails: '',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      name: parsed?.name || '',
      phone: parsed?.phone || '',
      district: parsed?.district || 'Mymensingh',
      area: parsed?.area || parsed?.areaName || '',
      areaName: parsed?.areaName || parsed?.area || '',
      address: parsed?.address || parsed?.roadDetails || '',
      roadDetails: parsed?.roadDetails || parsed?.address || '',
    };
  } catch {
    return {
      name: '',
      phone: '',
      district: 'Mymensingh',
      area: '',
      areaName: '',
      address: '',
      roadDetails: '',
    };
  }
}

export function saveCustomerInfo(info = {}) {
  if (typeof window === 'undefined') return;
  try {
    const prev = loadSavedCustomerInfo();
    const merged = {
      ...prev,
      ...info,
      area: info.area ?? info.areaName ?? prev.area,
      areaName: info.areaName ?? info.area ?? prev.areaName,
      address: info.address ?? info.roadDetails ?? prev.address,
      roadDetails: info.roadDetails ?? info.address ?? prev.roadDetails,
      district: info.district || prev.district || 'Mymensingh',
    };
    window.localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota / private mode errors
  }
}