export const shortsCategory = 'Shorts'
export const highlightsCategory = 'Highlights'
export const categories = ['Teaser', 'Pre-wedding', 'Haldi', 'Mehndi', 'Sangeet', 'Ceremony', 'Reception', 'Full film', shortsCategory, highlightsCategory]
export const artwork = ['Palace courtyard', 'Mehndi details', 'Sangeet evening', 'Haldi celebration', 'Wedding ceremony', 'Rooftop sunset'].map((name, index) => ({ name, src: `/art/film-${index + 1}.webp` }))
