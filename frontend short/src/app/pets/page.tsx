
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

const API_URL = "http://localhost:3001";

type WeightUnit = "g" | "kg";

type Pet = {
  id: number;
  name: string;
  species: string;
  breed: string | null;
  dateOfBirth: string | null;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  weight: number | null;
  weightUnit?: WeightUnit;
  medicalNotes: string | null;
};

const initialForm = {
  name: "",
  species: "dog",
  breed: "",
  dateOfBirth: "",
  gender: "UNKNOWN",
  weight: "",
  weightUnit: "kg" as WeightUnit,
  medicalNotes: "",
};

function calculateAge(dateOfBirth: string | null) {
  if (!dateOfBirth) return "Not provided";

  const birth = new Date(`${dateOfBirth}T00:00:00`);
  const today = new Date();

  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();

  if (today.getDate() < birth.getDate()) months--;

  if (months < 0) {
    years--;
    months += 12;
  }

  if (years < 0) return "Not provided";
  if (years === 0 && months === 0) return "Under 1 month";
  if (years === 0) return `${months} month${months === 1 ? "" : "s"}`;
  if (months === 0) return `${years} year${years === 1 ? "" : "s"}`;

  return `${years} year${years === 1 ? "" : "s"}, ${months} month${months === 1 ? "" : "s"}`;
}

function displayWeight(pet: Pet) {
  if (pet.weight === null || pet.weight === undefined) {
    return "Not provided";
  }

  return `${pet.weight} ${pet.weightUnit ?? "kg"}`;
}

export default function MyPetsPage() {
  const [pets, setPets] = useState<Pet[]>([]);
  const [form, setForm] = useState(initialForm);
  const [editingPetId, setEditingPetId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPets = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/pets`, {
        method: "GET",
        credentials: "include",
      });

      if (response.status === 401 || response.status === 403) {
        throw new Error("Please log in with a pet owner account to view your pets.");
      }

      if (!response.ok) {
        throw new Error("Unable to load your pets. Please try again.");
      }

      const data: Pet[] = await response.json();
      setPets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPets();
  }, [loadPets]);

  function updateField(field: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function resetForm() {
    setForm(initialForm);
    setEditingPetId(null);
  }

  function startEditing(pet: Pet) {
    setEditingPetId(pet.id);
    setForm({
      name: pet.name,
      species: pet.species,
      breed: pet.breed ?? "",
      dateOfBirth: pet.dateOfBirth ?? "",
      gender: pet.gender,
      weight: pet.weight?.toString() ?? "",
      weightUnit: pet.weightUnit ?? "kg",
      medicalNotes: pet.medicalNotes ?? "",
    });

    setError("");
    setSuccess("");
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      name: form.name.trim(),
      species: form.species,
      breed: form.breed.trim() || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      gender: form.gender,
      weight: form.weight ? Number(form.weight) : undefined,
      weightUnit: form.weight ? form.weightUnit : undefined,
      medicalNotes: form.medicalNotes.trim() || undefined,
    };

    try {
      const isEditing = editingPetId !== null;
      const response = await fetch(
        isEditing
          ? `${API_URL}/pets/${editingPetId}`
          : `${API_URL}/pets`,
        {
          method: isEditing ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : result.message || "Unable to save pet."
        );
      }

      resetForm();
      await loadPets();
      setSuccess(isEditing ? "Pet updated successfully." : "Pet added successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save pet.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(petId: number) {
    const confirmed = window.confirm("Are you sure you want to delete this pet?");
    if (!confirmed) return;

    setDeletingId(petId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/pets/${petId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || "Unable to delete pet.");
      }

      setPets((current) => current.filter((pet) => pet.id !== petId));

      if (editingPetId === petId) resetForm();

      setSuccess("Pet deleted successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete pet.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex justify-between bg-[#240702] px-6 py-5 text-white md:px-16">
        <a href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </a>
        <a href="/services" className="text-sm font-bold hover:text-[#FFBE6B]">
          Services
        </a>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-4xl font-black">My Pets 🐾</h1>
        <p className="mt-3 text-[#6B5148]">
          Keep your pets' information organized in one place.
        </p>

        {error && (
          <div role="alert" className="mt-6 rounded-xl bg-red-100 p-4 text-sm text-red-800">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="mt-6 rounded-xl bg-green-100 p-4 text-sm text-green-800">
            {success}
          </div>
        )}

        {loading ? (
          <p className="mt-10 rounded-2xl bg-white p-8 text-center">
            Loading your pets...
          </p>
        ) : pets.length === 0 ? (
          <div className="mt-10 rounded-3xl bg-white p-10 text-center shadow-sm">
            <div className="text-6xl">🐾</div>
            <h2 className="mt-4 text-2xl font-black">No pets added yet</h2>
            <p className="mt-2 text-[#6B5148]">
              Add your first pet using the form below.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {pets.map((pet) => (
              <article key={pet.id} className="rounded-3xl bg-[#E6D7FF] p-7 shadow-sm">
                <div className="text-5xl">
                  {pet.species.toLowerCase() === "dog"
                    ? "🐶"
                    : pet.species.toLowerCase() === "cat"
                    ? "🐱"
                    : pet.species.toLowerCase() === "bird"
                    ? "🐦"
                    : "🐾"}
                </div>

                <h2 className="mt-4 text-2xl font-black">{pet.name}</h2>
                <p>Species: {pet.species}</p>
                <p>Breed: {pet.breed || "Not provided"}</p>
                <p>Age: {calculateAge(pet.dateOfBirth)}</p>
                <p>Gender: {pet.gender}</p>
                <p>Weight: {displayWeight(pet)}</p>

                {pet.medicalNotes && (
                  <p className="mt-2 text-sm">
                    Medical notes: {pet.medicalNotes}
                  </p>
                )}

                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={() => startEditing(pet)}
                    className="rounded-full bg-[#240702] px-5 py-2 text-sm font-bold text-white hover:bg-[#513B32]"
                  >
                    Edit Pet
                  </button>

                  <button
                    type="button"
                    disabled={deletingId === pet.id}
                    onClick={() => handleDelete(pet.id)}
                    className="rounded-full bg-red-700 px-5 py-2 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {deletingId === pet.id ? "Deleting..." : "Remove Pet"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-12 rounded-3xl bg-white p-8 shadow-sm">
          <h2 className="text-2xl font-black">
            {editingPetId !== null ? "Edit Pet" : "Add a New Pet"}
          </h2>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <input
              required
              maxLength={80}
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Pet name"
              className="rounded-xl border p-3"
            />

            <select
              value={form.species}
              onChange={(e) => updateField("species", e.target.value)}
              className="rounded-xl border p-3"
            >
              <option value="dog">Dog</option>
              <option value="cat">Cat</option>
              <option value="bird">Bird</option>
              <option value="other">Other</option>
            </select>

            <input
              maxLength={80}
              value={form.breed}
              onChange={(e) => updateField("breed", e.target.value)}
              placeholder="Breed (optional)"
              className="rounded-xl border p-3"
            />

            <input
              type="date"
              value={form.dateOfBirth}
              max="9999-12-31"
              onChange={(e) => updateField("dateOfBirth", e.target.value)}
              className="rounded-xl border p-3"
            />

            <select
              value={form.gender}
              onChange={(e) => updateField("gender", e.target.value)}
              className="rounded-xl border p-3"
            >
              <option value="UNKNOWN">Gender not specified</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>

            <div className="flex gap-2">
              <input
                type="number"
                min="0.01"
                max={form.weightUnit === "g" ? "500000" : "500"}
                step="0.01"
                value={form.weight}
                onChange={(e) => updateField("weight", e.target.value)}
                placeholder="Weight (optional)"
                className="min-w-0 flex-1 rounded-xl border p-3"
              />

              <select
                aria-label="Weight unit"
                value={form.weightUnit}
                onChange={(e) => updateField("weightUnit", e.target.value)}
                className="w-24 rounded-xl border p-3"
              >
                <option value="g">g</option>
                <option value="kg">kg</option>
              </select>
            </div>

            <textarea
              value={form.medicalNotes}
              onChange={(e) => updateField("medicalNotes", e.target.value)}
              placeholder="Medical notes (optional)"
              maxLength={2000}
              rows={3}
              className="rounded-xl border p-3 md:col-span-2"
            />
          </div>

          <div className="mt-2 text-xs text-gray-500">
            Enter the weight and select grams (g) or kilograms (kg).
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#F26419] px-7 py-3 font-bold text-white hover:bg-[#d94e0b] disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingPetId !== null
                ? "Save Changes"
                : "+ Add Pet"}
            </button>

            {editingPetId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-full border-2 border-[#240702] px-7 py-3 font-bold"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}
