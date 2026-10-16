import { Angry, Frown, Heart, Laugh, Mars, Meh, Smile, Venus } from 'lucide-react'

// ids must match MeController.Moods on the backend
export const MOODS = [
  { id: 'happy', label: "I'm happy", Icon: Smile },
  { id: 'sad', label: "I'm sad", Icon: Frown },
  { id: 'excited', label: "I'm excited", Icon: Laugh },
  { id: 'angry', label: "I'm angry", Icon: Angry },
  { id: 'bored', label: "I'm bored", Icon: Meh },
  { id: 'love', label: "I'm in love", Icon: Heart },
]

// ids must match MeController.Genders on the backend
export const GENDERS = [{ id: 'male', label: 'Laki-laki', Icon: Mars }, { id: 'female', label: 'Perempuan', Icon: Venus }]
