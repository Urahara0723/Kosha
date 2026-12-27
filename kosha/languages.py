"""Language choices shared by the Ask UI, relay and server."""
LANGUAGES = {
    "en-IN": "English", "hi-IN": "Hindi", "bn-IN": "Bengali", "ta-IN": "Tamil",
    "te-IN": "Telugu", "kn-IN": "Kannada", "ml-IN": "Malayalam", "mr-IN": "Marathi",
    "gu-IN": "Gujarati", "pa-IN": "Punjabi", "od-IN": "Odia",
    "as-IN": "Assamese", "brx-IN": "Bodo", "doi-IN": "Dogri", "ks-IN": "Kashmiri",
    "kok-IN": "Konkani", "mai-IN": "Maithili", "mni-IN": "Manipuri", "ne-IN": "Nepali",
    "sa-IN": "Sanskrit", "sat-IN": "Santali", "sd-IN": "Sindhi", "ur-IN": "Urdu",
}
SPOKEN = frozenset("en-IN hi-IN bn-IN ta-IN te-IN kn-IN ml-IN mr-IN gu-IN pa-IN od-IN".split())
