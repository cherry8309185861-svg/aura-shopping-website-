export interface StudioSettingsData {
  studioName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  businessHours: string;
  googleMapsUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  yearsOfExperience: number;
  shootsCompleted: number;
  happyClients: number;
  aboutStory: string;
  philosophy: string;
  aboutHeroImage: string;
}

export interface PhotoData {
  id?: string;
  url: string;
  title?: string | null;
  altText?: string | null;
  caption?: string | null;
  isCover?: boolean;
  order?: number;
  width?: number | null;
  height?: number | null;
}

export interface ProjectData {
  id: string;
  title: string;
  slug: string;
  clientName?: string | null;
  description: string;
  shootDate?: string | Date | null;
  location: string;
  coverImage: string;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  isFeatured: boolean;
  isPublished: boolean;
  views: number;
  videoUrl?: string | null;
  equipmentUsed?: string | null;
  photos: PhotoData[];
  createdAt?: string | Date;
}

export interface CategoryData {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  order: number;
}

export interface ServiceData {
  id: string;
  title: string;
  slug: string;
  shortDesc: string;
  fullDesc: string;
  icon: string;
  coverImage: string;
  features: string[];
  isPopular: boolean;
  isActive: boolean;
  order: number;
}

export interface PackageData {
  id: string;
  title: string;
  category: string;
  price: string;
  priceNote?: string | null;
  description: string;
  duration: string;
  features: string[];
  isPopular: boolean;
  isActive: boolean;
  order: number;
}

export interface TestimonialData {
  id: string;
  clientName: string;
  shootType: string;
  review: string;
  rating: number;
  clientImage?: string | null;
  isApproved: boolean;
  isFeatured: boolean;
  shootDate?: string | null;
  createdAt?: string | Date;
}

export interface InquiryData {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  serviceType: string;
  eventType?: string | null;
  eventDate?: string | null;
  preferredShootDate?: string | null;
  location?: string | null;
  budgetRange?: string | null;
  message: string;
  status: "NEW" | "CONTACTED" | "BOOKED" | "COMPLETED" | "ARCHIVED";
  notes?: string | null;
  createdAt: string | Date;
}

export interface VideoData {
  id: string;
  title: string;
  category: string;
  videoUrl: string;
  embedUrl: string;
  thumbnail: string;
  duration?: string | null;
  description?: string | null;
  isFeatured: boolean;
  order: number;
}
