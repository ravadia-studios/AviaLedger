export interface AirportEntry {
  code: string;
  city: string;
  name: string;
  country: string;
  region: string;
  aliases?: string[];
}

export const AIRPORTS: AirportEntry[] = [
  // =========================================================================
  // INDIA (Full Commercial Coverage)
  // =========================================================================
  { code: "DEL", city: "New Delhi", name: "Indira Gandhi International Airport", country: "India", region: "IN", aliases: ["Delhi", "NCR", "Gurgaon", "Noida", "IGI"] },
  { code: "BOM", city: "Mumbai", name: "Chhatrapati Shivaji Maharaj International Airport", country: "India", region: "IN", aliases: ["Bombay", "CSMIA", "Maharashtra"] },
  { code: "BLR", city: "Bengaluru", name: "Kempegowda International Airport", country: "India", region: "IN", aliases: ["Bangalore", "KIA", "Karnataka"] },
  { code: "HYD", city: "Hyderabad", name: "Rajiv Gandhi International Airport", country: "India", region: "IN", aliases: ["Shamshabad", "Telangana"] },
  { code: "MAA", city: "Chennai", name: "Chennai International Airport", country: "India", region: "IN", aliases: ["Madras", "Tamil Nadu"] },
  { code: "CCU", city: "Kolkata", name: "Netaji Subhas Chandra Bose International Airport", country: "India", region: "IN", aliases: ["Calcutta", "Dum Dum", "West Bengal"] },
  { code: "IXR", city: "Ranchi", name: "Birsa Munda Airport", country: "India", region: "IN", aliases: ["Jharkhand", "Birsa Munda"] },
  { code: "GOI", city: "Goa", name: "Dabolim Airport", country: "India", region: "IN", aliases: ["Goa Dabolim", "South Goa", "Panaji", "Vasco"] },
  { code: "GOX", city: "Goa (Mopa)", name: "Manohar International Airport", country: "India", region: "IN", aliases: ["Goa", "Mopa", "North Goa", "Manohar"] },
  { code: "PNQ", city: "Pune", name: "Pune International Airport", country: "India", region: "IN", aliases: ["Lohegaon", "Maharashtra"] },
  { code: "AMD", city: "Ahmedabad", name: "Sardar Vallabhbhai Patel International Airport", country: "India", region: "IN", aliases: ["Gujarat", "Gandhinagar"] },
  { code: "JAI", city: "Jaipur", name: "Jaipur International Airport", country: "India", region: "IN", aliases: ["Pink City", "Rajasthan"] },
  { code: "COK", city: "Kochi", name: "Cochin International Airport", country: "India", region: "IN", aliases: ["Cochin", "Ernakulam", "Kerala", "Nedumbassery"] },
  { code: "TRV", city: "Thiruvananthapuram", name: "Trivandrum International Airport", country: "India", region: "IN", aliases: ["Trivandrum", "Kerala"] },
  { code: "PAT", city: "Patna", name: "Jay Prakash Narayan Airport", country: "India", region: "IN", aliases: ["Bihar"] },
  { code: "DGH", city: "Deoghar", name: "Deoghar Airport", country: "India", region: "IN", aliases: ["Jharkhand", "Baba Dham"] },
  { code: "RDP", city: "Durgapur", name: "Kazi Nazrul Islam Airport", country: "India", region: "IN", aliases: ["Andal", "Asansol", "West Bengal"] },
  { code: "IXB", city: "Bagdogra", name: "Bagdogra International Airport", country: "India", region: "IN", aliases: ["Siliguri", "Darjeeling", "Sikkim", "Gangtok"] },
  { code: "GAU", city: "Guwahati", name: "Lokpriya Gopinath Bordoloi International Airport", country: "India", region: "IN", aliases: ["Assam", "Dispur", "Northeast"] },
  { code: "LKO", city: "Lucknow", name: "Chaudhary Charan Singh International Airport", country: "India", region: "IN", aliases: ["Amausi", "Uttar Pradesh"] },
  { code: "VNS", city: "Varanasi", name: "Lal Bahadur Shastri International Airport", country: "India", region: "IN", aliases: ["Banaras", "Benares", "Kashi"] },
  { code: "BBI", city: "Bhubaneswar", name: "Biju Patnaik International Airport", country: "India", region: "IN", aliases: ["Odisha", "Orissa", "Puri"] },
  { code: "IDR", city: "Indore", name: "Devi Ahilya Bai Holkar Airport", country: "India", region: "IN", aliases: ["Madhya Pradesh"] },
  { code: "IXC", city: "Chandigarh", name: "Shaheed Bhagat Singh International Airport", country: "India", region: "IN", aliases: ["Mohali", "Panchkula", "Punjab"] },
  { code: "SXR", city: "Srinagar", name: "Sheikh ul-Alam International Airport", country: "India", region: "IN", aliases: ["Kashmir", "Jammu and Kashmir"] },
  { code: "IXL", city: "Leh", name: "Kushok Bakula Rimpochee Airport", country: "India", region: "IN", aliases: ["Ladakh"] },
  { code: "ATQ", city: "Amritsar", name: "Sri Guru Ram Dass Jee International Airport", country: "India", region: "IN", aliases: ["Punjab", "Golden Temple"] },
  { code: "NAG", city: "Nagpur", name: "Dr. Babasaheb Ambedkar International Airport", country: "India", region: "IN", aliases: ["Maharashtra"] },
  { code: "CJB", city: "Coimbatore", name: "Coimbatore International Airport", country: "India", region: "IN", aliases: ["Tamil Nadu", "Ooty"] },
  { code: "VTZ", city: "Visakhapatnam", name: "Visakhapatnam Airport", country: "India", region: "IN", aliases: ["Vizag", "Andhra Pradesh"] },
  { code: "STV", city: "Surat", name: "Surat Airport", country: "India", region: "IN", aliases: ["Gujarat"] },
  { code: "BDQ", city: "Vadodara", name: "Vadodara Airport", country: "India", region: "IN", aliases: ["Baroda", "Gujarat"] },
  { code: "BHO", city: "Bhopal", name: "Raja Bhoj Airport", country: "India", region: "IN", aliases: ["Madhya Pradesh"] },
  { code: "RPR", city: "Raipur", name: "Swami Vivekananda Airport", country: "India", region: "IN", aliases: ["Chhattisgarh"] },
  { code: "IXM", city: "Madurai", name: "Madurai Airport", country: "India", region: "IN", aliases: ["Tamil Nadu"] },
  { code: "IXE", city: "Mangaluru", name: "Mangaluru International Airport", country: "India", region: "IN", aliases: ["Mangalore", "Karnataka"] },
  { code: "IXZ", city: "Port Blair", name: "Veer Savarkar International Airport", country: "India", region: "IN", aliases: ["Andaman", "Nicobar", "Sri Vijaya Puram"] },
  { code: "UDR", city: "Udaipur", name: "Maharana Pratap Airport", country: "India", region: "IN", aliases: ["Rajasthan"] },
  { code: "JDH", city: "Jodhpur", name: "Jodhpur Airport", country: "India", region: "IN", aliases: ["Rajasthan", "Blue City"] },
  { code: "DED", city: "Dehradun", name: "Jolly Grant Airport", country: "India", region: "IN", aliases: ["Rishikesh", "Haridwar", "Mussoorie", "Uttarakhand"] },
  { code: "IXJ", city: "Jammu", name: "Jammu Airport", country: "India", region: "IN", aliases: ["Vaishno Devi", "Katra"] },
  { code: "IMF", city: "Imphal", name: "Bir Tikendrajit International Airport", country: "India", region: "IN", aliases: ["Manipur"] },
  { code: "IXA", city: "Agartala", name: "Maharaja Bir Bikram Airport", country: "India", region: "IN", aliases: ["Tripura"] },
  { code: "CNN", city: "Kannur", name: "Kannur International Airport", country: "India", region: "IN", aliases: ["Kerala"] },
  { code: "CCJ", city: "Kozhikode", name: "Calicut International Airport", country: "India", region: "IN", aliases: ["Calicut", "Kerala"] },
  { code: "TRZ", city: "Tiruchirappalli", name: "Tiruchirappalli International Airport", country: "India", region: "IN", aliases: ["Trichy", "Tamil Nadu"] },
  { code: "VGA", city: "Vijayawada", name: "Vijayawada Airport", country: "India", region: "IN", aliases: ["Amaravati", "Andhra Pradesh"] },
  { code: "TIR", city: "Tirupati", name: "Tirupati Airport", country: "India", region: "IN", aliases: ["Andhra Pradesh"] },
  { code: "IXG", city: "Belagavi", name: "Belagavi Airport", country: "India", region: "IN", aliases: ["Belgaum", "Karnataka"] },
  { code: "HBX", city: "Hubballi", name: "Hubballi Airport", country: "India", region: "IN", aliases: ["Hubli", "Dharwad", "Karnataka"] },
  { code: "RAJ", city: "Rajkot", name: "Rajkot International Airport", country: "India", region: "IN", aliases: ["Hirasar", "Gujarat"] },
  { code: "BHJ", city: "Bhuj", name: "Bhuj Airport", country: "India", region: "IN", aliases: ["Kutch", "Gujarat"] },
  { code: "IXY", city: "Kandla", name: "Kandla Airport", country: "India", region: "IN", aliases: ["Gandhidham", "Gujarat"] },
  { code: "IXU", city: "Chhatrapati Sambhajinagar", name: "Aurangabad Airport", country: "India", region: "IN", aliases: ["Aurangabad", "Ellora", "Ajanta"] },
  { code: "JLR", city: "Jabalpur", name: "Jabalpur Airport", country: "India", region: "IN", aliases: ["Madhya Pradesh"] },
  { code: "GWL", city: "Gwalior", name: "Rajmata Vijaya Raje Scindia Airport", country: "India", region: "IN", aliases: ["Madhya Pradesh"] },
  { code: "IXD", city: "Prayagraj", name: "Prayagraj Airport", country: "India", region: "IN", aliases: ["Allahabad", "Sangam"] },
  { code: "KNU", city: "Kanpur", name: "Kanpur Airport", country: "India", region: "IN", aliases: ["Uttar Pradesh"] },
  { code: "AYJ", city: "Ayodhya", name: "Maharshi Valmiki International Airport", country: "India", region: "IN", aliases: ["Faizabad", "Uttar Pradesh"] },
  { code: "AGR", city: "Agra", name: "Agra Airport", country: "India", region: "IN", aliases: ["Taj Mahal"] },
  { code: "GAY", city: "Gaya", name: "Gaya Airport", country: "India", region: "IN", aliases: ["Bodh Gaya", "Bihar"] },
  { code: "DBR", city: "Darbhanga", name: "Darbhanga Airport", country: "India", region: "IN", aliases: ["Bihar"] },
  { code: "IXW", city: "Jamshedpur", name: "Sonari Airport", country: "India", region: "IN", aliases: ["Tatanagar", "Jharkhand"] },
  { code: "DIB", city: "Dibrugarh", name: "Dibrugarh Airport", country: "India", region: "IN", aliases: ["Assam"] },
  { code: "JRH", city: "Jorhat", name: "Jorhat Airport", country: "India", region: "IN", aliases: ["Assam", "Kaziranga"] },
  { code: "IXS", city: "Silchar", name: "Silchar Airport", country: "India", region: "IN", aliases: ["Assam"] },
  { code: "SHL", city: "Shillong", name: "Shillong Airport", country: "India", region: "IN", aliases: ["Meghalaya", "Umroi"] },
  { code: "AJL", city: "Aizawl", name: "Lengpui Airport", country: "India", region: "IN", aliases: ["Mizoram"] },
  { code: "DMU", city: "Dimapur", name: "Dimapur Airport", country: "India", region: "IN", aliases: ["Nagaland"] },
  { code: "IXI", city: "Lilabari", name: "Lilabari Airport", country: "India", region: "IN", aliases: ["Assam"] },
  { code: "HGI", city: "Itanagar", name: "Donyi Polo Airport", country: "India", region: "IN", aliases: ["Arunachal Pradesh", "Hollongi"] },
  { code: "TEZ", city: "Tezpur", name: "Tezpur Airport", country: "India", region: "IN", aliases: ["Assam"] },
  { code: "RJA", city: "Rajahmundry", name: "Rajahmundry Airport", country: "India", region: "IN", aliases: ["Andhra Pradesh"] },
  { code: "MYQ", city: "Mysuru", name: "Mysore Airport", country: "India", region: "IN", aliases: ["Mysore", "Karnataka"] },
  { code: "IXV", city: "Along", name: "Pasighat Region", country: "India", region: "IN", aliases: ["Arunachal Pradesh"] },
  { code: "KLH", city: "Kolhapur", name: "Kolhapur Airport", country: "India", region: "IN", aliases: ["Maharashtra"] },
  { code: "SAG", city: "Shirdi", name: "Shirdi International Airport", country: "India", region: "IN", aliases: ["Maharashtra"] },
  { code: "ISK", city: "Nashik", name: "Nashik Airport", country: "India", region: "IN", aliases: ["Maharashtra"] },
  { code: "KJB", city: "Kurnool", name: "Kurnool Airport", country: "India", region: "IN", aliases: ["Andhra Pradesh"] },
  { code: "DHM", city: "Dharamshala", name: "Kangra Airport", country: "India", region: "IN", aliases: ["Gaggal", "McLeod Ganj", "Himachal"] },
  { code: "KUU", city: "Kullu", name: "Bhuntar Airport", country: "India", region: "IN", aliases: ["Manali", "Himachal"] },
  { code: "SLV", city: "Shimla", name: "Shimla Airport", country: "India", region: "IN", aliases: ["Himachal"] },
  { code: "JSA", city: "Jaisalmer", name: "Jaisalmer Airport", country: "India", region: "IN", aliases: ["Rajasthan"] },
  { code: "BKB", city: "Bikaner", name: "Nal Airport", country: "India", region: "IN", aliases: ["Rajasthan"] },
  { code: "KQH", city: "Ajmer", name: "Kishangarh Airport", country: "India", region: "IN", aliases: ["Pushkar", "Rajasthan"] },
  { code: "HJR", city: "Khajuraho", name: "Khajuraho Airport", country: "India", region: "IN", aliases: ["Madhya Pradesh"] },
  { code: "PBD", city: "Porbandar", name: "Porbandar Airport", country: "India", region: "IN", aliases: ["Gujarat"] },
  { code: "PGH", city: "Pantnagar", name: "Pantnagar Airport", country: "India", region: "IN", aliases: ["Nainital", "Uttarakhand"] },
  { code: "GOP", city: "Gorakhpur", name: "Gorakhpur Airport", country: "India", region: "IN", aliases: ["Uttar Pradesh"] },
  { code: "IXP", city: "Pathankot", name: "Pathankot Airport", country: "India", region: "IN", aliases: ["Punjab"] },
  { code: "TCR", city: "Thoothukudi", name: "Tuticorin Airport", country: "India", region: "IN", aliases: ["Tuticorin", "Tamil Nadu"] },
  { code: "CDP", city: "Kadapa", name: "Kadapa Airport", country: "India", region: "IN", aliases: ["Cuddapah", "Andhra Pradesh"] },
  { code: "NDC", city: "Nanded", name: "Shri Guru Gobind Singh Ji Airport", country: "India", region: "IN", aliases: ["Maharashtra"] },
  { code: "GBI", city: "Kalaburagi", name: "Kalaburagi Airport", country: "India", region: "IN", aliases: ["Gulbarga", "Karnataka"] },
  { code: "VDY", city: "Vidyanagar", name: "Jindal Vijaynagar Airport", country: "India", region: "IN", aliases: ["Hampi", "Ballari"] },
  { code: "SSE", city: "Solapur", name: "Solapur Airport", country: "India", region: "IN", aliases: ["Maharashtra"] },
  { code: "JHQ", city: "Jharsuguda", name: "Veer Surendra Sai Airport", country: "India", region: "IN", aliases: ["Odisha"] },

  // =========================================================================
  // UNITED STATES
  // =========================================================================
  { code: "JFK", city: "New York", name: "John F. Kennedy International Airport", country: "United States", region: "US", aliases: ["NYC", "Manhattan", "Queens", "NY"] },
  { code: "EWR", city: "Newark", name: "Newark Liberty International Airport", country: "United States", region: "US", aliases: ["New York", "NYC", "New Jersey", "NJ"] },
  { code: "LGA", city: "New York (LaGuardia)", name: "LaGuardia Airport", country: "United States", region: "US", aliases: ["New York", "NYC", "Queens"] },
  { code: "LAX", city: "Los Angeles", name: "Los Angeles International Airport", country: "United States", region: "US", aliases: ["LA", "California", "SoCal"] },
  { code: "SFO", city: "San Francisco", name: "San Francisco International Airport", country: "United States", region: "US", aliases: ["Bay Area", "SF", "California"] },
  { code: "SJC", city: "San Jose", name: "San Jose Mineta International Airport", country: "United States", region: "US", aliases: ["Silicon Valley", "Bay Area", "California"] },
  { code: "OAK", city: "Oakland", name: "Oakland International Airport", country: "United States", region: "US", aliases: ["Bay Area", "East Bay"] },
  { code: "ORD", city: "Chicago", name: "O'Hare International Airport", country: "United States", region: "US", aliases: ["Illinois", "O'Hare"] },
  { code: "MDW", city: "Chicago (Midway)", name: "Midway International Airport", country: "United States", region: "US", aliases: ["Chicago", "Illinois"] },
  { code: "ATL", city: "Atlanta", name: "Hartsfield-Jackson Atlanta International Airport", country: "United States", region: "US", aliases: ["Georgia"] },
  { code: "DFW", city: "Dallas", name: "Dallas/Fort Worth International Airport", country: "United States", region: "US", aliases: ["Fort Worth", "Texas"] },
  { code: "DAL", city: "Dallas (Love Field)", name: "Dallas Love Field", country: "United States", region: "US", aliases: ["Dallas", "Texas"] },
  { code: "SEA", city: "Seattle", name: "Seattle-Tacoma International Airport", country: "United States", region: "US", aliases: ["SeaTac", "Washington"] },
  { code: "MIA", city: "Miami", name: "Miami International Airport", country: "United States", region: "US", aliases: ["Florida", "South Beach"] },
  { code: "FLL", city: "Fort Lauderdale", name: "Fort Lauderdale-Hollywood International Airport", country: "United States", region: "US", aliases: ["Miami", "Florida"] },
  { code: "BOS", city: "Boston", name: "Logan International Airport", country: "United States", region: "US", aliases: ["Massachusetts"] },
  { code: "IAD", city: "Washington D.C.", name: "Dulles International Airport", country: "United States", region: "US", aliases: ["DC", "Dulles", "Virginia"] },
  { code: "DCA", city: "Washington (Reagan)", name: "Ronald Reagan Washington National Airport", country: "United States", region: "US", aliases: ["Washington", "DC", "Arlington"] },
  { code: "BWI", city: "Baltimore", name: "Baltimore/Washington International Airport", country: "United States", region: "US", aliases: ["Washington", "Maryland"] },
  { code: "LAS", city: "Las Vegas", name: "Harry Reid International Airport", country: "United States", region: "US", aliases: ["Vegas", "Nevada"] },
  { code: "DEN", city: "Denver", name: "Denver International Airport", country: "United States", region: "US", aliases: ["Colorado"] },
  { code: "PHX", city: "Phoenix", name: "Phoenix Sky Harbor International Airport", country: "United States", region: "US", aliases: ["Arizona", "Scottsdale"] },
  { code: "IAH", city: "Houston", name: "George Bush Intercontinental Airport", country: "United States", region: "US", aliases: ["Texas"] },
  { code: "HOU", city: "Houston (Hobby)", name: "William P. Hobby Airport", country: "United States", region: "US", aliases: ["Houston", "Texas"] },
  { code: "MSP", city: "Minneapolis", name: "Minneapolis-Saint Paul International Airport", country: "United States", region: "US", aliases: ["St Paul", "Minnesota"] },
  { code: "DTW", city: "Detroit", name: "Detroit Metropolitan Airport", country: "United States", region: "US", aliases: ["Michigan"] },
  { code: "PHL", city: "Philadelphia", name: "Philadelphia International Airport", country: "United States", region: "US", aliases: ["Philly", "Pennsylvania"] },
  { code: "CLT", city: "Charlotte", name: "Charlotte Douglas International Airport", country: "United States", region: "US", aliases: ["North Carolina"] },
  { code: "SAN", city: "San Diego", name: "San Diego International Airport", country: "United States", region: "US", aliases: ["California"] },
  { code: "AUS", city: "Austin", name: "Austin-Bergstrom International Airport", country: "United States", region: "US", aliases: ["Texas"] },
  { code: "MCO", city: "Orlando", name: "Orlando International Airport", country: "United States", region: "US", aliases: ["Florida", "Disney"] },
  { code: "TPA", city: "Tampa", name: "Tampa International Airport", country: "United States", region: "US", aliases: ["Florida"] },
  { code: "BNA", city: "Nashville", name: "Nashville International Airport", country: "United States", region: "US", aliases: ["Tennessee"] },
  { code: "SLC", city: "Salt Lake City", name: "Salt Lake City International Airport", country: "United States", region: "US", aliases: ["Utah"] },
  { code: "PDX", city: "Portland", name: "Portland International Airport", country: "United States", region: "US", aliases: ["Oregon"] },
  { code: "HNL", city: "Honolulu", name: "Daniel K. Inouye International Airport", country: "United States", region: "US", aliases: ["Hawaii", "Oahu"] },
  { code: "OGG", city: "Maui", name: "Kahului Airport", country: "United States", region: "US", aliases: ["Hawaii", "Kahului"] },
  { code: "RDU", city: "Raleigh-Durham", name: "Raleigh-Durham International Airport", country: "United States", region: "US", aliases: ["North Carolina", "Raleigh"] },
  { code: "STL", city: "St. Louis", name: "St. Louis Lambert International Airport", country: "United States", region: "US", aliases: ["Missouri"] },
  { code: "SMF", city: "Sacramento", name: "Sacramento International Airport", country: "United States", region: "US", aliases: ["California"] },
  { code: "MCI", city: "Kansas City", name: "Kansas City International Airport", country: "United States", region: "US", aliases: ["Missouri"] },
  { code: "CLE", city: "Cleveland", name: "Cleveland Hopkins International Airport", country: "United States", region: "US", aliases: ["Ohio"] },
  { code: "PIT", city: "Pittsburgh", name: "Pittsburgh International Airport", country: "United States", region: "US", aliases: ["Pennsylvania"] },
  { code: "IND", city: "Indianapolis", name: "Indianapolis International Airport", country: "United States", region: "US", aliases: ["Indiana"] },
  { code: "CMH", city: "Columbus", name: "John Glenn Columbus International Airport", country: "United States", region: "US", aliases: ["Ohio"] },
  { code: "CVG", city: "Cincinnati", name: "Cincinnati/Northern Kentucky International Airport", country: "United States", region: "US", aliases: ["Ohio", "Kentucky"] },
  { code: "MSY", city: "New Orleans", name: "Louis Armstrong New Orleans International Airport", country: "United States", region: "US", aliases: ["Louisiana"] },
  { code: "SAT", city: "San Antonio", name: "San Antonio International Airport", country: "United States", region: "US", aliases: ["Texas"] },
  { code: "ANC", city: "Anchorage", name: "Ted Stevens Anchorage International Airport", country: "United States", region: "US", aliases: ["Alaska"] },
  { code: "RSW", city: "Fort Myers", name: "Southwest Florida International Airport", country: "United States", region: "US", aliases: ["Florida"] },
  { code: "SNA", city: "Santa Ana", name: "John Wayne Airport", country: "United States", region: "US", aliases: ["Orange County", "California"] },
  { code: "BUR", city: "Burbank", name: "Hollywood Burbank Airport", country: "United States", region: "US", aliases: ["Los Angeles", "California"] },
  { code: "JAX", city: "Jacksonville", name: "Jacksonville International Airport", country: "United States", region: "US", aliases: ["Florida"] },
  { code: "MKE", city: "Milwaukee", name: "Milwaukee Mitchell International Airport", country: "United States", region: "US", aliases: ["Wisconsin"] },
  { code: "OMA", city: "Omaha", name: "Eppley Airfield", country: "United States", region: "US", aliases: ["Nebraska"] },
  { code: "BUF", city: "Buffalo", name: "Buffalo Niagara International Airport", country: "United States", region: "US", aliases: ["Niagara Falls", "New York"] },

  // =========================================================================
  // CANADA
  // =========================================================================
  { code: "YYZ", city: "Toronto", name: "Toronto Pearson International Airport", country: "Canada", region: "US", aliases: ["Ontario"] },
  { code: "YTZ", city: "Toronto (Billy Bishop)", name: "Billy Bishop Toronto City Airport", country: "Canada", region: "US", aliases: ["Toronto"] },
  { code: "YVR", city: "Vancouver", name: "Vancouver International Airport", country: "Canada", region: "US", aliases: ["British Columbia", "BC"] },
  { code: "YUL", city: "Montreal", name: "Montreal-Trudeau International Airport", country: "Canada", region: "US", aliases: ["Quebec"] },
  { code: "YYC", city: "Calgary", name: "Calgary International Airport", country: "Canada", region: "US", aliases: ["Alberta", "Banff"] },
  { code: "YEG", city: "Edmonton", name: "Edmonton International Airport", country: "Canada", region: "US", aliases: ["Alberta"] },
  { code: "YOW", city: "Ottawa", name: "Ottawa Macdonald-Cartier International Airport", country: "Canada", region: "US", aliases: ["Ontario"] },
  { code: "YHZ", city: "Halifax", name: "Halifax Stanfield International Airport", country: "Canada", region: "US", aliases: ["Nova Scotia"] },
  { code: "YWG", city: "Winnipeg", name: "Winnipeg Richardson International Airport", country: "Canada", region: "US", aliases: ["Manitoba"] },
  { code: "YQB", city: "Quebec City", name: "Quebec City Jean Lesage International Airport", country: "Canada", region: "US", aliases: ["Quebec"] },

  // =========================================================================
  // UNITED KINGDOM & IRELAND
  // =========================================================================
  { code: "LHR", city: "London", name: "London Heathrow Airport", country: "United Kingdom", region: "GB", aliases: ["UK", "Heathrow", "Britain", "England"] },
  { code: "LGW", city: "London (Gatwick)", name: "London Gatwick Airport", country: "United Kingdom", region: "GB", aliases: ["London", "Gatwick", "UK"] },
  { code: "STN", city: "London (Stansted)", name: "London Stansted Airport", country: "United Kingdom", region: "GB", aliases: ["London", "Stansted", "UK"] },
  { code: "LTN", city: "London (Luton)", name: "London Luton Airport", country: "United Kingdom", region: "GB", aliases: ["London", "Luton", "UK"] },
  { code: "LCY", city: "London (City)", name: "London City Airport", country: "United Kingdom", region: "GB", aliases: ["London", "UK"] },
  { code: "MAN", city: "Manchester", name: "Manchester Airport", country: "United Kingdom", region: "GB", aliases: ["UK", "England"] },
  { code: "EDI", city: "Edinburgh", name: "Edinburgh Airport", country: "United Kingdom", region: "GB", aliases: ["Scotland", "UK"] },
  { code: "BHX", city: "Birmingham", name: "Birmingham Airport", country: "United Kingdom", region: "GB", aliases: ["UK", "England"] },
  { code: "GLA", city: "Glasgow", name: "Glasgow Airport", country: "United Kingdom", region: "GB", aliases: ["Scotland", "UK"] },
  { code: "BRS", city: "Bristol", name: "Bristol Airport", country: "United Kingdom", region: "GB", aliases: ["UK"] },
  { code: "NCL", city: "Newcastle", name: "Newcastle International Airport", country: "United Kingdom", region: "GB", aliases: ["UK"] },
  { code: "BFS", city: "Belfast", name: "Belfast International Airport", country: "United Kingdom", region: "GB", aliases: ["Northern Ireland", "UK"] },
  { code: "DUB", city: "Dublin", name: "Dublin Airport", country: "Ireland", region: "EU", aliases: ["Eire"] },
  { code: "ORK", city: "Cork", name: "Cork Airport", country: "Ireland", region: "EU" },
  { code: "SNN", city: "Shannon", name: "Shannon Airport", country: "Ireland", region: "EU" },

  // =========================================================================
  // EUROPE
  // =========================================================================
  { code: "CDG", city: "Paris", name: "Charles de Gaulle Airport", country: "France", region: "EU", aliases: ["Roissy", "France"] },
  { code: "ORY", city: "Paris (Orly)", name: "Paris Orly Airport", country: "France", region: "EU", aliases: ["Paris", "France"] },
  { code: "NCE", city: "Nice", name: "Nice Cote d'Azur Airport", country: "France", region: "EU", aliases: ["Riviera", "Monaco"] },
  { code: "LYS", city: "Lyon", name: "Lyon-Saint Exupery Airport", country: "France", region: "EU" },
  { code: "MRS", city: "Marseille", name: "Marseille Provence Airport", country: "France", region: "EU" },
  { code: "TLS", city: "Toulouse", name: "Toulouse-Blagnac Airport", country: "France", region: "EU" },
  { code: "AMS", city: "Amsterdam", name: "Amsterdam Airport Schiphol", country: "Netherlands", region: "EU", aliases: ["Schiphol", "Holland"] },
  { code: "EIN", city: "Eindhoven", name: "Eindhoven Airport", country: "Netherlands", region: "EU" },
  { code: "BRU", city: "Brussels", name: "Brussels Airport", country: "Belgium", region: "EU" },
  { code: "FRA", city: "Frankfurt", name: "Frankfurt Airport", country: "Germany", region: "EU", aliases: ["Deutschland"] },
  { code: "MUC", city: "Munich", name: "Munich Airport", country: "Germany", region: "EU", aliases: ["Munchen", "Bavaria"] },
  { code: "BER", city: "Berlin", name: "Berlin Brandenburg Airport", country: "Germany", region: "EU" },
  { code: "DUS", city: "Dusseldorf", name: "Dusseldorf Airport", country: "Germany", region: "EU" },
  { code: "HAM", city: "Hamburg", name: "Hamburg Airport", country: "Germany", region: "EU" },
  { code: "STR", city: "Stuttgart", name: "Stuttgart Airport", country: "Germany", region: "EU" },
  { code: "CGN", city: "Cologne", name: "Cologne Bonn Airport", country: "Germany", region: "EU", aliases: ["Bonn", "Koln"] },
  { code: "MAD", city: "Madrid", name: "Adolfo Suarez Madrid-Barajas Airport", country: "Spain", region: "EU", aliases: ["Barajas"] },
  { code: "BCN", city: "Barcelona", name: "Barcelona-El Prat Airport", country: "Spain", region: "EU", aliases: ["El Prat", "Catalonia"] },
  { code: "PMI", city: "Palma de Mallorca", name: "Palma de Mallorca Airport", country: "Spain", region: "EU", aliases: ["Mallorca", "Majorca"] },
  { code: "AGP", city: "Malaga", name: "Malaga-Costa del Sol Airport", country: "Spain", region: "EU", aliases: ["Costa del Sol"] },
  { code: "ALC", city: "Alicante", name: "Alicante-Elche Airport", country: "Spain", region: "EU" },
  { code: "IBZ", city: "Ibiza", name: "Ibiza Airport", country: "Spain", region: "EU" },
  { code: "SVQ", city: "Seville", name: "Seville Airport", country: "Spain", region: "EU" },
  { code: "VLC", city: "Valencia", name: "Valencia Airport", country: "Spain", region: "EU" },
  { code: "TFS", city: "Tenerife", name: "Tenerife South Airport", country: "Spain", region: "EU", aliases: ["Canary Islands"] },
  { code: "FCO", city: "Rome", name: "Leonardo da Vinci-Fiumicino Airport", country: "Italy", region: "EU", aliases: ["Fiumicino", "Roma"] },
  { code: "CIA", city: "Rome (Ciampino)", name: "Ciampino Airport", country: "Italy", region: "EU", aliases: ["Rome"] },
  { code: "MXP", city: "Milan", name: "Milan Malpensa Airport", country: "Italy", region: "EU", aliases: ["Malpensa", "Milano"] },
  { code: "LIN", city: "Milan (Linate)", name: "Milan Linate Airport", country: "Italy", region: "EU", aliases: ["Milan"] },
  { code: "VCE", city: "Venice", name: "Venice Marco Polo Airport", country: "Italy", region: "EU", aliases: ["Venezia"] },
  { code: "FLR", city: "Florence", name: "Florence Airport", country: "Italy", region: "EU", aliases: ["Firenze", "Tuscany"] },
  { code: "NAP", city: "Naples", name: "Naples International Airport", country: "Italy", region: "EU", aliases: ["Napoli", "Amalfi"] },
  { code: "BLQ", city: "Bologna", name: "Bologna Guglielmo Marconi Airport", country: "Italy", region: "EU" },
  { code: "CTA", city: "Catania", name: "Catania-Fontanarossa Airport", country: "Italy", region: "EU", aliases: ["Sicily"] },
  { code: "ZRH", city: "Zurich", name: "Zurich Airport", country: "Switzerland", region: "EU", aliases: ["Swiss"] },
  { code: "GVA", city: "Geneva", name: "Geneva Airport", country: "Switzerland", region: "EU" },
  { code: "BSL", city: "Basel", name: "EuroAirport Basel Mulhouse Freiburg", country: "Switzerland", region: "EU" },
  { code: "VIE", city: "Vienna", name: "Vienna International Airport", country: "Austria", region: "EU", aliases: ["Wien"] },
  { code: "SZG", city: "Salzburg", name: "Salzburg Airport", country: "Austria", region: "EU" },
  { code: "LIS", city: "Lisbon", name: "Humberto Delgado Airport", country: "Portugal", region: "EU", aliases: ["Lisboa"] },
  { code: "OPO", city: "Porto", name: "Francisco Sa Carneiro Airport", country: "Portugal", region: "EU" },
  { code: "FAO", city: "Faro", name: "Faro Airport", country: "Portugal", region: "EU", aliases: ["Algarve"] },
  { code: "CPH", city: "Copenhagen", name: "Copenhagen Airport", country: "Denmark", region: "EU", aliases: ["Kastrup"] },
  { code: "ARN", city: "Stockholm", name: "Stockholm Arlanda Airport", country: "Sweden", region: "EU", aliases: ["Arlanda"] },
  { code: "GOT", city: "Gothenburg", name: "Gothenburg Landvetter Airport", country: "Sweden", region: "EU" },
  { code: "OSL", city: "Oslo", name: "Oslo Airport Gardermoen", country: "Norway", region: "EU" },
  { code: "BGO", city: "Bergen", name: "Bergen Airport", country: "Norway", region: "EU" },
  { code: "HEL", city: "Helsinki", name: "Helsinki-Vantaa Airport", country: "Finland", region: "EU" },
  { code: "KEF", city: "Reykjavik", name: "Keflavik International Airport", country: "Iceland", region: "EU", aliases: ["Iceland"] },
  { code: "PRG", city: "Prague", name: "Vaclav Havel Airport Prague", country: "Czech Republic", region: "EU", aliases: ["Praha"] },
  { code: "BUD", city: "Budapest", name: "Budapest Ferenc Liszt International Airport", country: "Hungary", region: "EU" },
  { code: "WAW", city: "Warsaw", name: "Warsaw Chopin Airport", country: "Poland", region: "EU" },
  { code: "KRK", city: "Krakow", name: "John Paul II International Airport", country: "Poland", region: "EU" },
  { code: "OTP", city: "Bucharest", name: "Henri Coanda International Airport", country: "Romania", region: "EU" },
  { code: "ATH", city: "Athens", name: "Athens International Airport", country: "Greece", region: "EU", aliases: ["Hellas"] },
  { code: "JTR", city: "Santorini", name: "Santorini National Airport", country: "Greece", region: "EU", aliases: ["Thira"] },
  { code: "JMK", city: "Mykonos", name: "Mykonos Airport", country: "Greece", region: "EU" },
  { code: "HER", city: "Heraklion", name: "Heraklion International Airport", country: "Greece", region: "EU", aliases: ["Crete"] },
  { code: "SKG", city: "Thessaloniki", name: "Thessaloniki Airport", country: "Greece", region: "EU" },
  { code: "ZAG", city: "Zagreb", name: "Zagreb Airport", country: "Croatia", region: "EU" },
  { code: "DBV", city: "Dubrovnik", name: "Dubrovnik Airport", country: "Croatia", region: "EU" },
  { code: "SPU", city: "Split", name: "Split Airport", country: "Croatia", region: "EU" },
  { code: "BEG", city: "Belgrade", name: "Belgrade Nikola Tesla Airport", country: "Serbia", region: "EU" },
  { code: "SOF", city: "Sofia", name: "Sofia Airport", country: "Bulgaria", region: "EU" },
  { code: "MLA", city: "Malta", name: "Malta International Airport", country: "Malta", region: "EU", aliases: ["Valletta"] },
  { code: "LCA", city: "Larnaca", name: "Larnaca International Airport", country: "Cyprus", region: "EU" },
  { code: "LUX", city: "Luxembourg", name: "Luxembourg Airport", country: "Luxembourg", region: "EU" },
  { code: "RIX", city: "Riga", name: "Riga International Airport", country: "Latvia", region: "EU" },
  { code: "TLL", city: "Tallinn", name: "Tallinn Airport", country: "Estonia", region: "EU" },
  { code: "VNO", city: "Vilnius", name: "Vilnius Airport", country: "Lithuania", region: "EU" },
  { code: "IST", city: "Istanbul", name: "Istanbul Airport", country: "Turkey", region: "EU", aliases: ["Turkiye"] },
  { code: "SAW", city: "Istanbul (Sabiha)", name: "Sabiha Gokcen International Airport", country: "Turkey", region: "EU", aliases: ["Istanbul"] },
  { code: "AYT", city: "Antalya", name: "Antalya Airport", country: "Turkey", region: "EU" },
  { code: "ESB", city: "Ankara", name: "Ankara Esenboga Airport", country: "Turkey", region: "EU" },
  { code: "ADB", city: "Izmir", name: "Izmir Adnan Menderes Airport", country: "Turkey", region: "EU" },
  { code: "GYD", city: "Baku", name: "Heydar Aliyev International Airport", country: "Azerbaijan", region: "AE" },
  { code: "TBS", city: "Tbilisi", name: "Tbilisi International Airport", country: "Georgia", region: "AE" },
  { code: "EVN", city: "Yerevan", name: "Zvartnots International Airport", country: "Armenia", region: "AE" },
  { code: "ALA", city: "Almaty", name: "Almaty International Airport", country: "Kazakhstan", region: "AE" },
  { code: "NQZ", city: "Astana", name: "Nursultan Nazarbayev International Airport", country: "Kazakhstan", region: "AE" },
  { code: "TAS", city: "Tashkent", name: "Islam Karimov Tashkent International Airport", country: "Uzbekistan", region: "AE" },

  // =========================================================================
  // MIDDLE EAST & AFRICA
  // =========================================================================
  { code: "DXB", city: "Dubai", name: "Dubai International Airport", country: "United Arab Emirates", region: "AE", aliases: ["UAE", "Emirates"] },
  { code: "DWC", city: "Dubai (Al Maktoum)", name: "Al Maktoum International Airport", country: "United Arab Emirates", region: "AE", aliases: ["Dubai", "UAE"] },
  { code: "AUH", city: "Abu Dhabi", name: "Zayed International Airport", country: "United Arab Emirates", region: "AE", aliases: ["UAE", "Etihad"] },
  { code: "SHJ", city: "Sharjah", name: "Sharjah International Airport", country: "United Arab Emirates", region: "AE", aliases: ["UAE"] },
  { code: "RKT", city: "Ras Al Khaimah", name: "Ras Al Khaimah International Airport", country: "United Arab Emirates", region: "AE", aliases: ["UAE"] },
  { code: "DOH", city: "Doha", name: "Hamad International Airport", country: "Qatar", region: "AE", aliases: ["Hamad"] },
  { code: "RUH", city: "Riyadh", name: "King Khalid International Airport", country: "Saudi Arabia", region: "AE", aliases: ["KSA"] },
  { code: "JED", city: "Jeddah", name: "King Abdulaziz International Airport", country: "Saudi Arabia", region: "AE", aliases: ["Mecca", "KSA"] },
  { code: "DMM", city: "Dammam", name: "King Fahd International Airport", country: "Saudi Arabia", region: "AE", aliases: ["KSA"] },
  { code: "MED", city: "Medina", name: "Prince Mohammad bin Abdulaziz Airport", country: "Saudi Arabia", region: "AE", aliases: ["Madinah", "KSA"] },
  { code: "MCT", city: "Muscat", name: "Muscat International Airport", country: "Oman", region: "AE" },
  { code: "SLL", city: "Salalah", name: "Salalah Airport", country: "Oman", region: "AE" },
  { code: "KWI", city: "Kuwait City", name: "Kuwait International Airport", country: "Kuwait", region: "AE", aliases: ["Kuwait"] },
  { code: "BAH", city: "Bahrain", name: "Bahrain International Airport", country: "Bahrain", region: "AE", aliases: ["Manama"] },
  { code: "AMM", city: "Amman", name: "Queen Alia International Airport", country: "Jordan", region: "AE" },
  { code: "BEY", city: "Beirut", name: "Beirut-Rafic Hariri International Airport", country: "Lebanon", region: "AE" },
  { code: "TLV", city: "Tel Aviv", name: "Ben Gurion Airport", country: "Israel", region: "AE" },
  { code: "CAI", city: "Cairo", name: "Cairo International Airport", country: "Egypt", region: "AE" },
  { code: "HRG", city: "Hurghada", name: "Hurghada International Airport", country: "Egypt", region: "AE" },
  { code: "SSH", city: "Sharm El Sheikh", name: "Sharm El Sheikh International Airport", country: "Egypt", region: "AE" },
  { code: "CMN", city: "Casablanca", name: "Mohammed V International Airport", country: "Morocco", region: "EU" },
  { code: "RAK", city: "Marrakech", name: "Marrakesh Menara Airport", country: "Morocco", region: "EU" },
  { code: "TUN", city: "Tunis", name: "Tunis-Carthage International Airport", country: "Tunisia", region: "EU" },
  { code: "ADD", city: "Addis Ababa", name: "Addis Ababa Bole International Airport", country: "Ethiopia", region: "AE" },
  { code: "NBO", city: "Nairobi", name: "Jomo Kenyatta International Airport", country: "Kenya", region: "AE" },
  { code: "MBA", city: "Mombasa", name: "Moi International Airport", country: "Kenya", region: "AE" },
  { code: "ZNZ", city: "Zanzibar", name: "Abeid Amani Karume International Airport", country: "Tanzania", region: "AE" },
  { code: "DAR", city: "Dar es Salaam", name: "Julius Nyerere International Airport", country: "Tanzania", region: "AE" },
  { code: "JNB", city: "Johannesburg", name: "O. R. Tambo International Airport", country: "South Africa", region: "AE", aliases: ["Joburg"] },
  { code: "CPT", city: "Cape Town", name: "Cape Town International Airport", country: "South Africa", region: "AE" },
  { code: "DUR", city: "Durban", name: "King Shaka International Airport", country: "South Africa", region: "AE" },
  { code: "LOS", city: "Lagos", name: "Murtala Muhammed International Airport", country: "Nigeria", region: "AE" },
  { code: "ACC", city: "Accra", name: "Kotoka International Airport", country: "Ghana", region: "AE" },
  { code: "MRU", city: "Mauritius", name: "Sir Seewoosagur Ramgoolam International Airport", country: "Mauritius", region: "AE", aliases: ["Port Louis"] },
  { code: "SEZ", city: "Seychelles", name: "Seychelles International Airport", country: "Seychelles", region: "AE", aliases: ["Mahe"] },

  // =========================================================================
  // SOUTH ASIA (Neighbors)
  // =========================================================================
  { code: "CMB", city: "Colombo", name: "Bandaranaike International Airport", country: "Sri Lanka", region: "IN", aliases: ["Sri Lanka"] },
  { code: "KTM", city: "Kathmandu", name: "Tribhuvan International Airport", country: "Nepal", region: "IN", aliases: ["Nepal"] },
  { code: "PKR", city: "Pokhara", name: "Pokhara International Airport", country: "Nepal", region: "IN" },
  { code: "DAC", city: "Dhaka", name: "Hazrat Shahjalal International Airport", country: "Bangladesh", region: "IN", aliases: ["Bangladesh"] },
  { code: "CGP", city: "Chattogram", name: "Shah Amanat International Airport", country: "Bangladesh", region: "IN", aliases: ["Chittagong"] },
  { code: "MLE", city: "Male", name: "Velana International Airport", country: "Maldives", region: "IN", aliases: ["Maldives"] },
  { code: "PBH", city: "Paro", name: "Paro International Airport", country: "Bhutan", region: "IN", aliases: ["Bhutan", "Thimphu"] },
  { code: "KHI", city: "Karachi", name: "Jinnah International Airport", country: "Pakistan", region: "IN" },
  { code: "LHE", city: "Lahore", name: "Allama Iqbal International Airport", country: "Pakistan", region: "IN" },
  { code: "ISB", city: "Islamabad", name: "Islamabad International Airport", country: "Pakistan", region: "IN" },

  // =========================================================================
  // ASIA-PACIFIC
  // =========================================================================
  { code: "SIN", city: "Singapore", name: "Singapore Changi Airport", country: "Singapore", region: "SG", aliases: ["Changi"] },
  { code: "BKK", city: "Bangkok", name: "Suvarnabhumi Airport", country: "Thailand", region: "SG", aliases: ["Thailand", "Suvarnabhumi"] },
  { code: "DMK", city: "Bangkok (Don Mueang)", name: "Don Mueang International Airport", country: "Thailand", region: "SG", aliases: ["Bangkok", "Thailand"] },
  { code: "HKT", city: "Phuket", name: "Phuket International Airport", country: "Thailand", region: "SG", aliases: ["Thailand"] },
  { code: "CNX", city: "Chiang Mai", name: "Chiang Mai International Airport", country: "Thailand", region: "SG" },
  { code: "KBV", city: "Krabi", name: "Krabi International Airport", country: "Thailand", region: "SG" },
  { code: "USM", city: "Koh Samui", name: "Samui International Airport", country: "Thailand", region: "SG", aliases: ["Samui"] },
  { code: "KUL", city: "Kuala Lumpur", name: "Kuala Lumpur International Airport", country: "Malaysia", region: "SG", aliases: ["KL", "KLIA", "Malaysia"] },
  { code: "PEN", city: "Penang", name: "Penang International Airport", country: "Malaysia", region: "SG" },
  { code: "LGK", city: "Langkawi", name: "Langkawi International Airport", country: "Malaysia", region: "SG" },
  { code: "BKI", city: "Kota Kinabalu", name: "Kota Kinabalu International Airport", country: "Malaysia", region: "SG", aliases: ["Sabah"] },
  { code: "SGN", city: "Ho Chi Minh City", name: "Tan Son Nhat International Airport", country: "Vietnam", region: "SG", aliases: ["Saigon", "Vietnam"] },
  { code: "HAN", city: "Hanoi", name: "Noi Bai International Airport", country: "Vietnam", region: "SG", aliases: ["Vietnam"] },
  { code: "DAD", city: "Da Nang", name: "Da Nang International Airport", country: "Vietnam", region: "SG", aliases: ["Hoi An", "Vietnam"] },
  { code: "PQC", city: "Phu Quoc", name: "Phu Quoc International Airport", country: "Vietnam", region: "SG", aliases: ["Vietnam"] },
  { code: "REP", city: "Siem Reap", name: "Siem Reap-Angkor International Airport", country: "Cambodia", region: "SG", aliases: ["Angkor Wat"] },
  { code: "PNH", city: "Phnom Penh", name: "Phnom Penh International Airport", country: "Cambodia", region: "SG" },
  { code: "RGN", city: "Yangon", name: "Yangon International Airport", country: "Myanmar", region: "SG" },
  { code: "CGK", city: "Jakarta", name: "Soekarno-Hatta International Airport", country: "Indonesia", region: "SG", aliases: ["Indonesia"] },
  { code: "DPS", city: "Bali", name: "Ngurah Rai International Airport", country: "Indonesia", region: "SG", aliases: ["Denpasar", "Ubud", "Indonesia"] },
  { code: "SUB", city: "Surabaya", name: "Juanda International Airport", country: "Indonesia", region: "SG" },
  { code: "MNL", city: "Manila", name: "Ninoy Aquino International Airport", country: "Philippines", region: "SG", aliases: ["Philippines"] },
  { code: "CEB", city: "Cebu", name: "Mactan-Cebu International Airport", country: "Philippines", region: "SG" },
  { code: "MPH", city: "Boracay", name: "Caticlan Airport", country: "Philippines", region: "SG", aliases: ["Caticlan"] },
  { code: "HKG", city: "Hong Kong", name: "Hong Kong International Airport", country: "Hong Kong", region: "SG", aliases: ["HK", "Chek Lap Kok"] },
  { code: "MFM", city: "Macau", name: "Macau International Airport", country: "Macau", region: "SG" },
  { code: "TPE", city: "Taipei", name: "Taiwan Taoyuan International Airport", country: "Taiwan", region: "SG", aliases: ["Taiwan"] },
  { code: "KHH", city: "Kaohsiung", name: "Kaohsiung International Airport", country: "Taiwan", region: "SG" },
  { code: "HND", city: "Tokyo (Haneda)", name: "Tokyo Haneda Airport", country: "Japan", region: "SG", aliases: ["Tokyo", "Haneda", "Japan"] },
  { code: "NRT", city: "Tokyo", name: "Narita International Airport", country: "Japan", region: "SG", aliases: ["Narita", "Japan"] },
  { code: "KIX", city: "Osaka", name: "Kansai International Airport", country: "Japan", region: "SG", aliases: ["Kyoto", "Kansai", "Japan"] },
  { code: "CTS", city: "Sapporo", name: "New Chitose Airport", country: "Japan", region: "SG", aliases: ["Hokkaido", "Japan"] },
  { code: "FUK", city: "Fukuoka", name: "Fukuoka Airport", country: "Japan", region: "SG", aliases: ["Japan"] },
  { code: "NGO", city: "Nagoya", name: "Chubu Centrair International Airport", country: "Japan", region: "SG", aliases: ["Japan"] },
  { code: "OKA", city: "Okinawa", name: "Naha Airport", country: "Japan", region: "SG", aliases: ["Japan"] },
  { code: "ICN", city: "Seoul", name: "Incheon International Airport", country: "South Korea", region: "SG", aliases: ["Incheon", "Korea"] },
  { code: "GMP", city: "Seoul (Gimpo)", name: "Gimpo International Airport", country: "South Korea", region: "SG", aliases: ["Seoul", "Korea"] },
  { code: "PUS", city: "Busan", name: "Gimhae International Airport", country: "South Korea", region: "SG", aliases: ["Korea"] },
  { code: "CJU", city: "Jeju", name: "Jeju International Airport", country: "South Korea", region: "SG", aliases: ["Korea"] },
  { code: "PEK", city: "Beijing", name: "Beijing Capital International Airport", country: "China", region: "SG", aliases: ["China"] },
  { code: "PKX", city: "Beijing (Daxing)", name: "Beijing Daxing International Airport", country: "China", region: "SG", aliases: ["Beijing", "China"] },
  { code: "PVG", city: "Shanghai", name: "Shanghai Pudong International Airport", country: "China", region: "SG", aliases: ["Pudong", "China"] },
  { code: "SHA", city: "Shanghai (Hongqiao)", name: "Shanghai Hongqiao International Airport", country: "China", region: "SG", aliases: ["Shanghai", "China"] },
  { code: "CAN", city: "Guangzhou", name: "Guangzhou Baiyun International Airport", country: "China", region: "SG", aliases: ["China", "Canton"] },
  { code: "SZX", city: "Shenzhen", name: "Shenzhen Bao'an International Airport", country: "China", region: "SG", aliases: ["China"] },
  { code: "CTU", city: "Chengdu", name: "Chengdu Tianfu International Airport", country: "China", region: "SG", aliases: ["China"] },
  { code: "HGH", city: "Hangzhou", name: "Hangzhou Xiaoshan International Airport", country: "China", region: "SG", aliases: ["China"] },
  { code: "XIY", city: "Xi'an", name: "Xi'an Xianyang International Airport", country: "China", region: "SG", aliases: ["China"] },
  { code: "KMG", city: "Kunming", name: "Kunming Changshui International Airport", country: "China", region: "SG", aliases: ["China"] },
  { code: "SYD", city: "Sydney", name: "Sydney Kingsford Smith Airport", country: "Australia", region: "SG", aliases: ["NSW", "Australia"] },
  { code: "MEL", city: "Melbourne", name: "Melbourne Airport", country: "Australia", region: "SG", aliases: ["Tullamarine", "Victoria", "Australia"] },
  { code: "BNE", city: "Brisbane", name: "Brisbane Airport", country: "Australia", region: "SG", aliases: ["Queensland", "Australia"] },
  { code: "PER", city: "Perth", name: "Perth Airport", country: "Australia", region: "SG", aliases: ["Australia"] },
  { code: "ADL", city: "Adelaide", name: "Adelaide Airport", country: "Australia", region: "SG", aliases: ["Australia"] },
  { code: "OOL", city: "Gold Coast", name: "Gold Coast Airport", country: "Australia", region: "SG", aliases: ["Australia"] },
  { code: "CNS", city: "Cairns", name: "Cairns Airport", country: "Australia", region: "SG", aliases: ["Great Barrier Reef"] },
  { code: "AKL", city: "Auckland", name: "Auckland Airport", country: "New Zealand", region: "SG", aliases: ["NZ"] },
  { code: "CHC", city: "Christchurch", name: "Christchurch International Airport", country: "New Zealand", region: "SG", aliases: ["NZ"] },
  { code: "ZQN", city: "Queenstown", name: "Queenstown Airport", country: "New Zealand", region: "SG", aliases: ["NZ"] },
  { code: "WLG", city: "Wellington", name: "Wellington International Airport", country: "New Zealand", region: "SG", aliases: ["NZ"] },
  { code: "NAN", city: "Nadi", name: "Nadi International Airport", country: "Fiji", region: "SG", aliases: ["Fiji"] },

  // =========================================================================
  // LATIN AMERICA & CARIBBEAN
  // =========================================================================
  { code: "MEX", city: "Mexico City", name: "Benito Juarez International Airport", country: "Mexico", region: "US", aliases: ["CDMX", "Mexico"] },
  { code: "CUN", city: "Cancun", name: "Cancun International Airport", country: "Mexico", region: "US", aliases: ["Riviera Maya", "Tulum", "Mexico"] },
  { code: "GDL", city: "Guadalajara", name: "Guadalajara International Airport", country: "Mexico", region: "US" },
  { code: "MTY", city: "Monterrey", name: "Monterrey International Airport", country: "Mexico", region: "US" },
  { code: "SJD", city: "Los Cabos", name: "Los Cabos International Airport", country: "Mexico", region: "US", aliases: ["Cabo"] },
  { code: "PVR", city: "Puerto Vallarta", name: "Licenciado Gustavo Diaz Ordaz International Airport", country: "Mexico", region: "US" },
  { code: "GRU", city: "Sao Paulo", name: "Sao Paulo/Guarulhos International Airport", country: "Brazil", region: "US", aliases: ["Guarulhos", "Brazil"] },
  { code: "GIG", city: "Rio de Janeiro", name: "Rio de Janeiro/Galeao International Airport", country: "Brazil", region: "US", aliases: ["Rio", "Brazil"] },
  { code: "EZE", city: "Buenos Aires", name: "Ministro Pistarini International Airport", country: "Argentina", region: "US", aliases: ["Ezeiza", "Argentina"] },
  { code: "BOG", city: "Bogota", name: "El Dorado International Airport", country: "Colombia", region: "US", aliases: ["Colombia"] },
  { code: "MDE", city: "Medellin", name: "Jose Maria Cordova International Airport", country: "Colombia", region: "US" },
  { code: "CTG", city: "Cartagena", name: "Rafael Nunez International Airport", country: "Colombia", region: "US" },
  { code: "LIM", city: "Lima", name: "Jorge Chavez International Airport", country: "Peru", region: "US", aliases: ["Peru", "Machu Picchu"] },
  { code: "SCL", city: "Santiago", name: "Arturo Merino Benitez International Airport", country: "Chile", region: "US", aliases: ["Chile"] },
  { code: "PTY", city: "Panama City", name: "Tocumen International Airport", country: "Panama", region: "US", aliases: ["Panama"] },
  { code: "SJO", city: "San Jose", name: "Juan Santamaria International Airport", country: "Costa Rica", region: "US", aliases: ["Costa Rica"] },
  { code: "PUJ", city: "Punta Cana", name: "Punta Cana International Airport", country: "Dominican Republic", region: "US" },
  { code: "MBJ", city: "Montego Bay", name: "Sangster International Airport", country: "Jamaica", region: "US", aliases: ["Jamaica"] },
  { code: "NAS", city: "Nassau", name: "Lynden Pindling International Airport", country: "Bahamas", region: "US", aliases: ["Bahamas"] },
  { code: "SJU", city: "San Juan", name: "Luis Munoz Marin International Airport", country: "Puerto Rico", region: "US", aliases: ["Puerto Rico"] },
  { code: "AUA", city: "Aruba", name: "Queen Beatrix International Airport", country: "Aruba", region: "US" },
];

const AIRPORT_BY_CODE = new Map<string, AirportEntry>();
for (const airport of AIRPORTS) {
  if (!AIRPORT_BY_CODE.has(airport.code)) {
    AIRPORT_BY_CODE.set(airport.code, airport);
  }
}

export const AIRPORT_CITIES: Record<string, string> = Object.fromEntries(
  AIRPORTS.map((a) => [a.code, a.city])
);

const POPULAR_BY_REGION: Record<string, string[]> = {
  IN: ["DEL", "BOM", "BLR", "HYD", "CCU", "IXR"],
  US: ["JFK", "LAX", "SFO", "ORD", "ATL", "MIA"],
  GB: ["LHR", "LGW", "MAN", "EDI", "DXB", "JFK"],
  UK: ["LHR", "LGW", "MAN", "EDI", "DXB", "JFK"],
  EU: ["CDG", "AMS", "FRA", "BCN", "MAD", "LHR"],
  AE: ["DXB", "AUH", "DOH", "BOM", "DEL", "LHR"],
  SG: ["SIN", "BKK", "KUL", "DEL", "HKG", "SYD"],
};

export function getAirportByCode(code: string): AirportEntry | undefined {
  return AIRPORT_BY_CODE.get(code.trim().toUpperCase());
}

export function getAirportCityName(code: string): string {
  const normalized = code.trim().toUpperCase();
  return AIRPORT_BY_CODE.get(normalized)?.city ?? normalized;
}

function scoreAirport(airport: AirportEntry, q: string): number {
  const code = airport.code.toLowerCase();
  const city = airport.city.toLowerCase();
  const name = airport.name.toLowerCase();
  const country = airport.country.toLowerCase();
  const aliases = (airport.aliases ?? []).map((a) => a.toLowerCase());

  if (code === q) return 1000;
  if (code.startsWith(q)) return 850;
  if (city.startsWith(q)) return 750;
  if (aliases.some((a) => a.startsWith(q))) return 700;
  if (city.includes(q)) return 560;
  if (aliases.some((a) => a.includes(q))) return 520;
  if (name.includes(q)) return 420;
  if (country.startsWith(q)) return 310;
  if (country.includes(q)) return 260;
  return 0;
}

/**
 * Instant client-side search across airports, cities, aliases, and countries.
 * Returns 6 regional popular airports when query is empty.
 */
export function searchAirports(
  query: string,
  region?: string,
  limit = 8
): AirportEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    const key = (region ?? "IN").trim().toUpperCase();
    const codes = POPULAR_BY_REGION[key] ?? POPULAR_BY_REGION.IN;
    return codes
      .map((c) => AIRPORT_BY_CODE.get(c))
      .filter((a): a is AirportEntry => Boolean(a))
      .slice(0, limit);
  }

  const scored: Array<{ airport: AirportEntry; score: number }> = [];
  for (const airport of AIRPORTS) {
    const s = scoreAirport(airport, q);
    if (s > 0) {
      // Slight regional tie-breaker so local hubs float up on ambiguous queries
      const regionBoost =
        region && airport.region.toUpperCase() === region.toUpperCase() ? 25 : 0;
      scored.push({ airport, score: s + regionBoost });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.airport.city.localeCompare(b.airport.city);
  });

  return scored.slice(0, limit).map((item) => item.airport);
}

/**
 * Safely resolves either a 3-letter airport code or a typed city/alias name
 * into the top confident airport match.
 */
export function resolveAirportCode(
  input: string,
  region?: string
): { code: string; city: string; name: string } | null {
  const cleaned = input.trim();
  if (!cleaned) return null;

  // Handle formatted combobox labels like "Ranchi (IXR)"
  const parenMatch = cleaned.match(/\(([A-Za-z]{3})\)\s*$/);
  if (parenMatch) {
    const code = parenMatch[1].toUpperCase();
    const found = AIRPORT_BY_CODE.get(code);
    return found
      ? { code: found.code, city: found.city, name: found.name }
      : { code, city: code, name: code };
  }

  // Exact 3-letter code
  if (/^[A-Za-z]{3}$/.test(cleaned)) {
    const code = cleaned.toUpperCase();
    const found = AIRPORT_BY_CODE.get(code);
    return found
      ? { code: found.code, city: found.city, name: found.name }
      : { code, city: code, name: code };
  }

  const top = searchAirports(cleaned, region, 1)[0];
  if (!top) return null;
  return { code: top.code, city: top.city, name: top.name };
}

/**
 * Returns true if an airport code matches a free-text search by code, city,
 * alternate alias (e.g. Bangalore, Bombay), airport name, or country.
 */
export function matchesAirportQuery(code: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const normalized = code.trim().toUpperCase();
  if (normalized.toLowerCase().includes(q)) return true;
  const entry = AIRPORT_BY_CODE.get(normalized);
  if (!entry) return false;
  return scoreAirport(entry, q) > 0;
}
