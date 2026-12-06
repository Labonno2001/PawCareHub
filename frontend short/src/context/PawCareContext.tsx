
"use client";

// ============================================================
// PawCare Hub – Centralized State Context + localStorage Sync
// ============================================================

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  useState,
  type ReactNode,
} from "react";

import type {
  PawCareState,
  User,
  Pet,
  ServiceItem,
  TimeSlot,
  Booking,
  PaymentRecord,
  VetVisitNote,
  Review,
  Notification,
  UserRole,
  BookingStatus,
  PaymentStatus,
} from "@/types/pawcare";

import { seedData } from "@/data/seedData";

const API_URL = "http://127.0.0.1:3001";
const STORAGE_KEY = "pawcare_hub_data_v2";
const LEGACY_STORAGE_KEY = "pawcare_hub_state";

// ── Helpers ──────────────────────────────────────────────

const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const txnRef = () =>
  `TXN-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random()
    .toString(36)
    .slice(2, 7)
    .toUpperCase()}`;

const roleMap: Record<string, UserRole> = {
  PET_OWNER: "owner",
  VETERINARIAN: "vet",
  SERVICE_PROVIDER: "provider",
  ADMIN: "admin",
};


// Convert backend user data into frontend user format.
function mapBackendUser(backendUser: any): User {
  const role = roleMap[backendUser.role];

  if (!role) {
    throw new Error("Unknown account role");
  }

  return {
    id: String(backendUser.id),
    name: backendUser.fullName,
    email: backendUser.email,
    phone: backendUser.phone,
    role,
    isApproved: true,
    providerApplicationStatus:
      backendUser.providerApplicationStatus ?? "NOT_APPLIED",
    createdAt: backendUser.createdAt || new Date().toISOString(),
  };
}

// ── Load local demo data ──────────────────────────────────

function loadState(): PawCareState {
  if (typeof window === "undefined") {
    return { ...seedData, currentUser: null };
  }

  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);

    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw) {
      const saved = JSON.parse(raw) as Partial<PawCareState>;

      return {
        ...seedData,
        ...saved,
        currentUser: null,
      };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }

  return { ...seedData, currentUser: null };
}

// ── Save local demo data ──────────────────────────────────

function saveState(state: PawCareState) {
  if (typeof window === "undefined") return;

  try {
    const safeState: PawCareState = {
      ...state,
      currentUser: null,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
  } catch {
    // Storage unavailable or quota exceeded.
  }
}

// ── Action types ─────────────────────────────────────────

type Action =
  | { type: "RESET" }
  | { type: "LOGIN"; payload: User }
  | { type: "LOGOUT" }
  | { type: "SWITCH_ROLE"; payload: UserRole }
  | { type: "REGISTER_USER"; payload: User }
  | { type: "UPDATE_USER"; payload: Partial<User> & { id: string } }
  | { type: "ADD_PET"; payload: Pet }
  | { type: "UPDATE_PET"; payload: Partial<Pet> & { id: string } }
  | { type: "DELETE_PET"; payload: string }
  | { type: "ADD_SERVICE"; payload: ServiceItem }
  | { type: "UPDATE_SERVICE"; payload: Partial<ServiceItem> & { id: string } }
  | { type: "ADD_TIMESLOT"; payload: TimeSlot }
  | { type: "UPDATE_TIMESLOT"; payload: Partial<TimeSlot> & { id: string } }
  | {
      type: "CREATE_BOOKING";
      payload: {
        booking: Booking;
        payment: PaymentRecord;
        timeSlotId: string;
      };
    }
  | {
      type: "UPDATE_BOOKING_STATUS";
      payload: { id: string; status: BookingStatus };
    }
  | { type: "CANCEL_BOOKING"; payload: string }
  | { type: "REQUEST_RESCHEDULE"; payload: string }
  | { type: "ADD_VET_NOTE"; payload: VetVisitNote }
  | { type: "ADD_REVIEW"; payload: Review }
  | { type: "ADD_NOTIFICATION"; payload: Notification }
  | { type: "MARK_NOTIFICATION_READ"; payload: string }
  | { type: "MARK_ALL_NOTIFICATIONS_READ"; payload: string }
  | { type: "APPROVE_USER"; payload: string }
  | { type: "DELETE_USER"; payload: string };

// ── Reducer ──────────────────────────────────────────────

function reducer(state: PawCareState, action: Action): PawCareState {
  switch (action.type) {
    case "RESET":
      return { ...seedData, currentUser: null };

    case "LOGIN":
      return { ...state, currentUser: action.payload };

    case "LOGOUT":
      return { ...state, currentUser: null };

    case "SWITCH_ROLE": {
      const roleUsers = state.users.filter(
        (user) => user.role === action.payload,
      );

      return {
        ...state,
        currentUser: roleUsers[0] ?? state.currentUser,
      };
    }

    case "REGISTER_USER":
      return {
        ...state,
        users: [...state.users, action.payload],
      };

    case "UPDATE_USER": {
      const users = state.users.map((user) =>
        user.id === action.payload.id
          ? { ...user, ...action.payload }
          : user,
      );

      const currentUser =
        state.currentUser?.id === action.payload.id
          ? ({ ...state.currentUser, ...action.payload } as User)
          : state.currentUser;

      return { ...state, users, currentUser };
    }

    case "ADD_PET":
      return {
        ...state,
        pets: [...state.pets, action.payload],
      };

    case "UPDATE_PET":
      return {
        ...state,
        pets: state.pets.map((pet) =>
          pet.id === action.payload.id
            ? { ...pet, ...action.payload }
            : pet,
        ),
      };

    case "DELETE_PET":
      return {
        ...state,
        pets: state.pets.filter((pet) => pet.id !== action.payload),
      };

    case "ADD_SERVICE":
      return {
        ...state,
        services: [...state.services, action.payload],
      };

    case "UPDATE_SERVICE":
      return {
        ...state,
        services: state.services.map((service) =>
          service.id === action.payload.id
            ? { ...service, ...action.payload }
            : service,
        ),
      };

    case "ADD_TIMESLOT":
      return {
        ...state,
        timeSlots: [...state.timeSlots, action.payload],
      };

    case "UPDATE_TIMESLOT":
      return {
        ...state,
        timeSlots: state.timeSlots.map((slot) =>
          slot.id === action.payload.id
            ? { ...slot, ...action.payload }
            : slot,
        ),
      };

    case "CREATE_BOOKING": {
      const { booking, payment, timeSlotId } = action.payload;

      const timeSlots = state.timeSlots.map((slot) =>
        slot.id === timeSlotId
          ? {
              ...slot,
              isBooked: true,
              bookingId: booking.id,
            }
          : slot,
      );

      return {
        ...state,
        bookings: [...state.bookings, booking],
        payments: [...state.payments, payment],
        timeSlots,
      };
    }

    case "UPDATE_BOOKING_STATUS":
      return {
        ...state,
        bookings: state.bookings.map((booking) =>
          booking.id === action.payload.id
            ? {
                ...booking,
                status: action.payload.status,
                updatedAt: new Date().toISOString(),
              }
            : booking,
        ),
      };

    case "CANCEL_BOOKING": {
      const booking = state.bookings.find(
        (item) => item.id === action.payload,
      );

      const timeSlots = booking
        ? state.timeSlots.map((slot) =>
            slot.id === booking.timeSlotId
              ? {
                  ...slot,
                  isBooked: false,
                  bookingId: undefined,
                }
              : slot,
          )
        : state.timeSlots;

      return {
        ...state,

        bookings: state.bookings.map((item) =>
          item.id === action.payload
            ? {
                ...item,
                status: "Cancelled" as BookingStatus,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),

        payments: state.payments.map((payment) =>
          payment.bookingId === action.payload
            ? { ...payment, status: "Refunded" as PaymentStatus }
            : payment,
        ),

        timeSlots,
      };
    }

    case "REQUEST_RESCHEDULE":
      return {
        ...state,
        bookings: state.bookings.map((booking) =>
          booking.id === action.payload
            ? {
                ...booking,
                rescheduleRequested: true,
                updatedAt: new Date().toISOString(),
              }
            : booking,
        ),
      };

    case "ADD_VET_NOTE":
      return {
        ...state,
        vetNotes: [...state.vetNotes, action.payload],
      };

    case "ADD_REVIEW":
      return {
        ...state,
        reviews: [...state.reviews, action.payload],
      };

    case "ADD_NOTIFICATION":
      return {
        ...state,
        notifications: [...state.notifications, action.payload],
      };

    case "MARK_NOTIFICATION_READ":
      return {
        ...state,
        notifications: state.notifications.map((notification) =>
          notification.id === action.payload
            ? { ...notification, isRead: true }
            : notification,
        ),
      };

    case "MARK_ALL_NOTIFICATIONS_READ":
      return {
        ...state,
        notifications: state.notifications.map((notification) =>
          notification.userId === action.payload
            ? { ...notification, isRead: true }
            : notification,
        ),
      };

    case "APPROVE_USER":
      return {
        ...state,
        users: state.users.map((user) =>
          user.id === action.payload
            ? { ...user, isApproved: true }
            : user,
        ),
      };

    case "DELETE_USER":
      return {
        ...state,
        users: state.users.filter((user) => user.id !== action.payload),
      };

    default:
      return state;
  }
}

// ── Context value ────────────────────────────────────────

interface PawCareContextValue {
  state: PawCareState;
  authLoading: boolean;

  // Authentication
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;

  register: (data: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<User>;

  switchRole: (role: UserRole) => void;

  // Users
  updateUser: (data: Partial<User> & { id: string }) => void;
  approveUser: (id: string) => void;
  deleteUser: (id: string) => void;

  // Pets
  addPet: (data: Omit<Pet, "id" | "createdAt">) => Pet;
  updatePet: (data: Partial<Pet> & { id: string }) => void;
  deletePet: (id: string) => void;

  // Services
  addService: (data: Omit<ServiceItem, "id" | "createdAt">) => ServiceItem;
  updateService: (data: Partial<ServiceItem> & { id: string }) => void;

  // Time slots
  addTimeSlot: (data: Omit<TimeSlot, "id" | "isBooked">) => TimeSlot;
  updateTimeSlot: (data: Partial<TimeSlot> & { id: string }) => void;

  // Bookings
  createBooking: (data: {
    ownerId: string;
    petId: string;
    serviceId: string;
    providerId: string;
    timeSlotId: string;
    totalAmount: number;
    notes?: string;
    symptomSummary?: string;
    paymentMethod: PaymentRecord["method"];
  }) => { booking: Booking; payment: PaymentRecord } | null;

  updateBookingStatus: (id: string, status: BookingStatus) => void;
  cancelBooking: (id: string) => void;
  requestReschedule: (id: string) => void;

  // Vet notes
  addVetNote: (data: Omit<VetVisitNote, "id" | "createdAt">) => VetVisitNote;

  // Reviews
  addReview: (data: Omit<Review, "id" | "createdAt">) => Review;

  // Notifications
  addNotification: (data: Omit<Notification, "id" | "createdAt">) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (userId: string) => void;

  // Lookups
  getUserById: (id: string) => User | undefined;
  getPetById: (id: string) => Pet | undefined;
  getServiceById: (id: string) => ServiceItem | undefined;
  getProviderRating: (providerId: string) => number;

  // Reset
  resetData: () => void;

  // Helpers
  uid: () => string;
}

const PawCareContext = createContext<PawCareContextValue | null>(null);

// ── Provider ─────────────────────────────────────────────

export function PawCareProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(
    reducer,
    undefined,
    loadState,
  );

  const [authLoading, setAuthLoading] = useState(true);

  // Persist demo data, never authentication.
  useEffect(() => {
    saveState(state);
  }, [state]);

  // ── Restore server-side authentication session ──────────

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const response = await fetch(`${API_URL}/users/me`, {
          method: "GET",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          if (isMounted) {
            dispatch({ type: "LOGOUT" });
          }
          return;
        }

        const result = await response.json();
        const backendUser = result.user ?? result;

        const user = mapBackendUser(backendUser);

        if (isMounted) {
          dispatch({
            type: "LOGIN",
            payload: user,
          });
        }
      } catch (error) {
        console.error("Session restoration failed:", error);

        if (isMounted) {
          dispatch({ type: "LOGOUT" });
        }
      } finally {
        if (isMounted) {
          setAuthLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // ── Authentication ─────────────────────────────────────

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const response = await fetch(`${API_URL}/users/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(data.message)
            ? data.message.join(", ")
            : data.message || "Login failed",
        );
      }

      const backendUser = data.user;
      const user = mapBackendUser(backendUser);

      dispatch({
        type: "LOGIN",
        payload: user,
      });

      return user;
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    const response = await fetch(`${API_URL}/users/logout`, {
      method: "POST",
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Could not log out. Please try again.");
    }

    dispatch({ type: "LOGOUT" });
  }, []);

  const register = useCallback(
    async (
      data: {
        fullName: string;
        email: string;
        phone: string;
        password: string;
      },
    ): Promise<User> => {
      const response = await fetch(`${API_URL}/users/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email: data.email.trim(),
          password: data.password,
          fullName: data.fullName.trim(),
          phone: data.phone.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : result.message || "Registration failed",
        );
      }

      const backendUser = result.user;

      return {
        id: String(backendUser.id),
        name: backendUser.fullName,
        email: backendUser.email,
        phone: backendUser.phone,
        role: "owner",
        isApproved: true,
        createdAt: new Date().toISOString(),
      };
    },
    [],
  );

  const switchRole = useCallback(
    (role: UserRole) => {
      dispatch({
        type: "SWITCH_ROLE",
        payload: role,
      });
    },
    [],
  );

  // ── Users ──────────────────────────────────────────────

  const updateUser = useCallback(
    (data: Partial<User> & { id: string }) =>
      dispatch({ type: "UPDATE_USER", payload: data }),
    [],
  );

  const approveUser = useCallback(
    (id: string) => dispatch({ type: "APPROVE_USER", payload: id }),
    [],
  );

  const deleteUser = useCallback(
    (id: string) => dispatch({ type: "DELETE_USER", payload: id }),
    [],
  );

  // ── Pets ───────────────────────────────────────────────

  const addPet = useCallback(
    (data: Omit<Pet, "id" | "createdAt">): Pet => {
      const pet: Pet = {
        ...data,
        id: uid(),
        createdAt: new Date().toISOString(),
      };

      dispatch({ type: "ADD_PET", payload: pet });

      return pet;
    },
    [],
  );

  const updatePet = useCallback(
    (data: Partial<Pet> & { id: string }) =>
      dispatch({ type: "UPDATE_PET", payload: data }),
    [],
  );

  const deletePet = useCallback(
    (id: string) => dispatch({ type: "DELETE_PET", payload: id }),
    [],
  );

  // ── Services ───────────────────────────────────────────

  const addService = useCallback(
    (data: Omit<ServiceItem, "id" | "createdAt">): ServiceItem => {
      const service: ServiceItem = {
        ...data,
        id: uid(),
        createdAt: new Date().toISOString(),
      };

      dispatch({ type: "ADD_SERVICE", payload: service });

      return service;
    },
    [],
  );

  const updateService = useCallback(
    (data: Partial<ServiceItem> & { id: string }) =>
      dispatch({ type: "UPDATE_SERVICE", payload: data }),
    [],
  );

  // ── Time slots ─────────────────────────────────────────

  const addTimeSlot = useCallback(
    (data: Omit<TimeSlot, "id" | "isBooked">): TimeSlot => {
      const slot: TimeSlot = {
        ...data,
        id: uid(),
        isBooked: false,
      };

      dispatch({ type: "ADD_TIMESLOT", payload: slot });

      return slot;
    },
    [],
  );

  const updateTimeSlot = useCallback(
    (data: Partial<TimeSlot> & { id: string }) =>
      dispatch({ type: "UPDATE_TIMESLOT", payload: data }),
    [],
  );

  // ── Bookings ───────────────────────────────────────────

  const createBooking = useCallback(
    (data: {
      ownerId: string;
      petId: string;
      serviceId: string;
      providerId: string;
      timeSlotId: string;
      totalAmount: number;
      notes?: string;
      symptomSummary?: string;
      paymentMethod: PaymentRecord["method"];
    }) => {
      const slot = state.timeSlots.find(
        (item) => item.id === data.timeSlotId,
      );

      if (!slot || slot.isBooked) return null;

      const bookingId = uid();
      const ref = txnRef();
      const now = new Date().toISOString();

      const booking: Booking = {
        id: bookingId,
        ownerId: data.ownerId,
        petId: data.petId,
        serviceId: data.serviceId,
        providerId: data.providerId,
        timeSlotId: data.timeSlotId,
        status: "Pending",
        paymentStatus: "Paid",
        transactionRef: ref,
        totalAmount: data.totalAmount,
        notes: data.notes,
        symptomSummary: data.symptomSummary,
        createdAt: now,
        updatedAt: now,
      };

      const payment: PaymentRecord = {
        id: uid(),
        bookingId,
        amount: data.totalAmount,
        transactionRef: ref,
        method: data.paymentMethod,
        status: "Paid",
        paidAt: now,
      };

      dispatch({
        type: "CREATE_BOOKING",
        payload: {
          booking,
          payment,
          timeSlotId: data.timeSlotId,
        },
      });

      return { booking, payment };
    },
    [state.timeSlots],
  );

  const updateBookingStatus = useCallback(
    (id: string, status: BookingStatus) =>
      dispatch({
        type: "UPDATE_BOOKING_STATUS",
        payload: { id, status },
      }),
    [],
  );

  const cancelBooking = useCallback(
    (id: string) => dispatch({ type: "CANCEL_BOOKING", payload: id }),
    [],
  );

  const requestReschedule = useCallback(
    (id: string) =>
      dispatch({ type: "REQUEST_RESCHEDULE", payload: id }),
    [],
  );

  // ── Vet notes ──────────────────────────────────────────

  const addVetNote = useCallback(
    (data: Omit<VetVisitNote, "id" | "createdAt">): VetVisitNote => {
      const note: VetVisitNote = {
        ...data,
        id: uid(),
        createdAt: new Date().toISOString(),
      };

      dispatch({ type: "ADD_VET_NOTE", payload: note });

      return note;
    },
    [],
  );

  // ── Reviews ────────────────────────────────────────────

  const addReview = useCallback(
    (data: Omit<Review, "id" | "createdAt">): Review => {
      const review: Review = {
        ...data,
        id: uid(),
        createdAt: new Date().toISOString(),
      };

      dispatch({ type: "ADD_REVIEW", payload: review });

      return review;
    },
    [],
  );

  // ── Notifications ──────────────────────────────────────

  const addNotification = useCallback(
    (data: Omit<Notification, "id" | "createdAt">) => {
      const notification: Notification = {
        ...data,
        id: uid(),
        createdAt: new Date().toISOString(),
      };

      dispatch({
        type: "ADD_NOTIFICATION",
        payload: notification,
      });
    },
    [],
  );

  const markNotificationRead = useCallback(
    (id: string) =>
      dispatch({ type: "MARK_NOTIFICATION_READ", payload: id }),
    [],
  );

  const markAllNotificationsRead = useCallback(
    (userId: string) =>
      dispatch({
        type: "MARK_ALL_NOTIFICATIONS_READ",
        payload: userId,
      }),
    [],
  );

  // ── Lookups ────────────────────────────────────────────

  const getUserById = useCallback(
    (id: string) => state.users.find((user) => user.id === id),
    [state.users],
  );

  const getPetById = useCallback(
    (id: string) => state.pets.find((pet) => pet.id === id),
    [state.pets],
  );

  const getServiceById = useCallback(
    (id: string) => state.services.find((service) => service.id === id),
    [state.services],
  );

  const getProviderRating = useCallback(
    (providerId: string) => {
      const providerReviews = state.reviews.filter(
        (review) => review.providerId === providerId,
      );

      if (providerReviews.length === 0) return 0;

      return (
        providerReviews.reduce((sum, review) => sum + review.rating, 0) /
        providerReviews.length
      );
    },
    [state.reviews],
  );

  // ── Reset ──────────────────────────────────────────────

  const resetData = useCallback(
    () => dispatch({ type: "RESET" }),
    [],
  );

  // ── Context value ──────────────────────────────────────

  const value: PawCareContextValue = {
    state,
    authLoading,

    login,
    logout,
    register,
    switchRole,

    updateUser,
    approveUser,
    deleteUser,

    addPet,
    updatePet,
    deletePet,

    addService,
    updateService,

    addTimeSlot,
    updateTimeSlot,

    createBooking,
    updateBookingStatus,
    cancelBooking,
    requestReschedule,

    addVetNote,
    addReview,

    addNotification,
    markNotificationRead,
    markAllNotificationsRead,

    getUserById,
    getPetById,
    getServiceById,
    getProviderRating,

    resetData,
    uid,
  };

  return (
    <PawCareContext.Provider value={value}>
      {children}
    </PawCareContext.Provider>
  );
}

// ── Hook ─────────────────────────────────────────────────

export function usePawCare(): PawCareContextValue {
  const ctx = useContext(PawCareContext);

  if (!ctx) {
    throw new Error("usePawCare must be used within PawCareProvider");
  }

  return ctx;
}
