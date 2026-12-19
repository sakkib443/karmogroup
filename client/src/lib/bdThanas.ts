/**
 * The upazilas and city thanas of each district, keyed by the district name in lib/bdGeo.
 * Offered at checkout once the district is known; a customer can still type another place.
 * In the big cities the well-known areas are listed too, since people write those.
 */
const T: Record<string, string> = {
    // Barishal
    Barguna: 'Amtali, Bamna, Barguna Sadar, Betagi, Patharghata, Taltali',
    Barishal: 'Agailjhara, Airport, Babuganj, Bakerganj, Banaripara, Barishal Sadar, Gournadi, Hizla, Kawnia, Kotwali, Mehendiganj, Muladi, Wazirpur',
    Bhola: 'Bhola Sadar, Borhanuddin, Char Fasson, Daulatkhan, Lalmohan, Manpura, Tazumuddin',
    Jhalokathi: 'Jhalokathi Sadar, Kathalia, Nalchity, Rajapur',
    Patuakhali: 'Bauphal, Dashmina, Dumki, Galachipa, Kalapara, Mirzaganj, Patuakhali Sadar, Rangabali',
    Pirojpur: 'Bhandaria, Indurkani, Kawkhali, Mathbaria, Nazirpur, Nesarabad, Pirojpur Sadar',
    // Chattogram
    Bandarban: 'Alikadam, Bandarban Sadar, Lama, Naikhongchhari, Rowangchhari, Ruma, Thanchi',
    Brahmanbaria: 'Akhaura, Ashuganj, Bancharampur, Bijoynagar, Brahmanbaria Sadar, Kasba, Nabinagar, Nasirnagar, Sarail',
    Chandpur: 'Chandpur Sadar, Faridganj, Haimchar, Haziganj, Kachua, Matlab Dakshin, Matlab Uttar, Shahrasti',
    Chattogram: 'Agrabad, Akbar Shah, Anwara, Bakalia, Bandar, Banshkhali, Bayazid Bostami, Boalkhali, Chandanaish, Chandgaon, Chawkbazar, Double Mooring, EPZ, Fatikchhari, Halishahar, Hathazari, Karnaphuli, Khulshi, Kotwali, Lohagara, Mirsharai, Pahartali, Panchlaish, Patenga, Patiya, Rangunia, Raozan, Sadarghat, Sandwip, Satkania, Sitakunda',
    "Cox's Bazar": "Chakaria, Cox's Bazar Sadar, Eidgaon, Kutubdia, Maheshkhali, Pekua, Ramu, Teknaf, Ukhiya",
    Cumilla: 'Barura, Brahmanpara, Burichang, Chandina, Chauddagram, Cumilla Sadar, Cumilla Sadar Dakshin, Daudkandi, Debidwar, Homna, Laksam, Lalmai, Meghna, Monohorgonj, Muradnagar, Nangalkot, Titas',
    Feni: 'Chhagalnaiya, Daganbhuiyan, Feni Sadar, Fulgazi, Parshuram, Sonagazi',
    Khagrachhari: 'Dighinala, Guimara, Khagrachhari Sadar, Lakshmichhari, Mahalchhari, Manikchhari, Matiranga, Panchhari, Ramgarh',
    Lakshmipur: 'Kamalnagar, Lakshmipur Sadar, Raipur, Ramganj, Ramgati',
    Noakhali: 'Begumganj, Chatkhil, Companiganj, Hatiya, Kabirhat, Noakhali Sadar, Senbagh, Sonaimuri, Subarnachar',
    Rangamati: 'Baghaichhari, Barkal, Belaichhari, Juraichhari, Kaptai, Kawkhali, Langadu, Naniarchar, Rajasthali, Rangamati Sadar',
    // Dhaka
    Dhaka: 'Adabor, Agargaon, Ashulia, Azimpur, Badda, Banani, Banasree, Bangshal, Baridhara, Bashundhara, Bhashantek, Bimanbandar, Cantonment, Chawkbazar, Dakshinkhan, Darus Salam, Demra, Dhamrai, Dhanmondi, Dohar, Elephant Road, Farmgate, Gendaria, Gulshan, Hatirjheel, Hazaribagh, Jatrabari, Kadamtali, Kafrul, Kalabagan, Kamrangirchar, Keraniganj, Khilgaon, Khilkhet, Kotwali, Lalbagh, Lalmatia, Malibagh, Mirpur, Moghbazar, Mohakhali, Mohammadpur, Motijheel, Mugda, Nawabganj, New Market, Nikunja, Pallabi, Paltan, Ramna, Rampura, Rupnagar, Sabujbagh, Savar, Shah Ali, Shahbagh, Shahjahanpur, Sher-e-Bangla Nagar, Shyamoli, Shyampur, Sutrapur, Tejgaon, Tejgaon Industrial Area, Turag, Uttara, Uttarkhan, Vatara, Wari',
    Faridpur: 'Alfadanga, Bhanga, Boalmari, Charbhadrasan, Faridpur Sadar, Madhukhali, Nagarkanda, Sadarpur, Saltha',
    Gazipur: 'Bason, Gacha, Gazipur Sadar, Kaliakair, Kaliganj, Kapasia, Kashimpur, Konabari, Pubail, Sreepur, Tongi East, Tongi West',
    Gopalganj: 'Gopalganj Sadar, Kashiani, Kotalipara, Muksudpur, Tungipara',
    Kishoreganj: 'Austagram, Bajitpur, Bhairab, Hossainpur, Itna, Karimganj, Katiadi, Kishoreganj Sadar, Kuliarchar, Mithamain, Nikli, Pakundia, Tarail',
    Madaripur: 'Dasar, Kalkini, Madaripur Sadar, Rajoir, Shibchar',
    Manikganj: 'Daulatpur, Ghior, Harirampur, Manikganj Sadar, Saturia, Shibalaya, Singair',
    Munshiganj: 'Gazaria, Louhajang, Munshiganj Sadar, Sirajdikhan, Sreenagar, Tongibari',
    Narayanganj: 'Araihazar, Bandar, Fatullah, Narayanganj Sadar, Rupganj, Siddhirganj, Sonargaon',
    Narsingdi: 'Belabo, Monohardi, Narsingdi Sadar, Palash, Raipura, Shibpur',
    Rajbari: 'Baliakandi, Goalanda, Kalukhali, Pangsha, Rajbari Sadar',
    Shariatpur: 'Bhedarganj, Damudya, Gosairhat, Naria, Shariatpur Sadar, Zajira',
    Tangail: 'Basail, Bhuapur, Delduar, Dhanbari, Ghatail, Gopalpur, Kalihati, Madhupur, Mirzapur, Nagarpur, Sakhipur, Tangail Sadar',
    // Khulna
    Bagerhat: 'Bagerhat Sadar, Chitalmari, Fakirhat, Kachua, Mollahat, Mongla, Morrelganj, Rampal, Sarankhola',
    Chuadanga: 'Alamdanga, Chuadanga Sadar, Damurhuda, Jibannagar',
    Jashore: 'Abhaynagar, Bagherpara, Benapole, Chaugachha, Jashore Sadar, Jhikargachha, Keshabpur, Manirampur, Sharsha',
    Jhenaidah: 'Harinakunda, Jhenaidah Sadar, Kaliganj, Kotchandpur, Maheshpur, Shailkupa',
    Khulna: 'Aranghata, Batiaghata, Dacope, Daulatpur, Dighalia, Dumuria, Harintana, Khalishpur, Khan Jahan Ali, Khulna Sadar, Koyra, Labanchara, Paikgachha, Phultala, Rupsha, Sonadanga, Terokhada',
    Kushtia: 'Bheramara, Daulatpur, Khoksa, Kumarkhali, Kushtia Sadar, Mirpur',
    Magura: 'Magura Sadar, Mohammadpur, Shalikha, Sreepur',
    Meherpur: 'Gangni, Meherpur Sadar, Mujibnagar',
    Narail: 'Kalia, Lohagara, Narail Sadar',
    Satkhira: 'Assasuni, Debhata, Kalaroa, Kaliganj, Satkhira Sadar, Shyamnagar, Tala',
    // Mymensingh
    Jamalpur: 'Bakshiganj, Dewanganj, Islampur, Jamalpur Sadar, Madarganj, Melandaha, Sarishabari',
    Mymensingh: 'Bhaluka, Dhobaura, Fulbaria, Gaffargaon, Gauripur, Haluaghat, Ishwarganj, Muktagachha, Mymensingh Sadar, Nandail, Phulpur, Tarakanda, Trishal',
    Netrokona: 'Atpara, Barhatta, Durgapur, Kalmakanda, Kendua, Khaliajuri, Madan, Mohanganj, Netrokona Sadar, Purbadhala',
    Sherpur: 'Jhenaigati, Nakla, Nalitabari, Sherpur Sadar, Sreebardi',
    // Rajshahi
    Bogura: 'Adamdighi, Bogura Sadar, Dhunat, Dhupchanchia, Gabtali, Kahaloo, Nandigram, Sariakandi, Shajahanpur, Sherpur, Shibganj, Sonatala',
    Chapainawabganj: 'Bholahat, Chapainawabganj Sadar, Gomastapur, Nachole, Shibganj',
    Joypurhat: 'Akkelpur, Joypurhat Sadar, Kalai, Khetlal, Panchbibi',
    Naogaon: 'Atrai, Badalgachhi, Dhamoirhat, Manda, Mohadevpur, Naogaon Sadar, Niamatpur, Patnitala, Porsha, Raninagar, Sapahar',
    Natore: 'Bagatipara, Baraigram, Gurudaspur, Lalpur, Naldanga, Natore Sadar, Singra',
    Pabna: 'Atgharia, Bera, Bhangura, Chatmohar, Faridpur, Ishwardi, Pabna Sadar, Santhia, Sujanagar',
    Rajshahi: 'Bagha, Bagmara, Boalia, Chandrima, Charghat, Durgapur, Godagari, Kashiadanga, Katakhali, Matihar, Mohanpur, Paba, Puthia, Rajpara, Shah Makhdum, Tanore',
    Sirajganj: 'Belkuchi, Chauhali, Kamarkhanda, Kazipur, Raiganj, Shahjadpur, Sirajganj Sadar, Tarash, Ullahpara',
    // Rangpur
    Dinajpur: 'Biral, Birampur, Birganj, Bochaganj, Chirirbandar, Dinajpur Sadar, Ghoraghat, Hakimpur, Kaharole, Khansama, Nawabganj, Parbatipur, Phulbari',
    Gaibandha: 'Fulchhari, Gaibandha Sadar, Gobindaganj, Palashbari, Sadullapur, Saghata, Sundarganj',
    Kurigram: 'Bhurungamari, Char Rajibpur, Chilmari, Kurigram Sadar, Nageshwari, Phulbari, Rajarhat, Raumari, Ulipur',
    Lalmonirhat: 'Aditmari, Hatibandha, Kaliganj, Lalmonirhat Sadar, Patgram',
    Nilphamari: 'Dimla, Domar, Jaldhaka, Kishoreganj, Nilphamari Sadar, Saidpur',
    Panchagarh: 'Atwari, Boda, Debiganj, Panchagarh Sadar, Tetulia',
    Rangpur: 'Badarganj, Gangachara, Haragach, Kaunia, Kotwali, Mahiganj, Mithapukur, Pirgachha, Pirganj, Rangpur Sadar, Tajhat, Taraganj',
    Thakurgaon: 'Baliadangi, Haripur, Pirganj, Ranisankail, Thakurgaon Sadar',
    // Sylhet
    Habiganj: 'Ajmiriganj, Bahubal, Baniachong, Chunarughat, Habiganj Sadar, Lakhai, Madhabpur, Nabiganj, Shayestaganj',
    Moulvibazar: 'Barlekha, Juri, Kamalganj, Kulaura, Moulvibazar Sadar, Rajnagar, Sreemangal',
    Sunamganj: 'Bishwamvarpur, Chhatak, Derai, Dharmapasha, Dowarabazar, Jagannathpur, Jamalganj, Madhyanagar, Shalla, Shantiganj, Sunamganj Sadar, Tahirpur',
    Sylhet: 'Airport, Balaganj, Beanibazar, Bishwanath, Companiganj, Dakshin Surma, Fenchuganj, Golapganj, Gowainghat, Jaintiapur, Jalalabad, Kanaighat, Kotwali, Moglabazar, Osmani Nagar, Shah Poran, Sylhet Sadar, Zakiganj',
};

export const thanasOf = (district?: string): string[] => (district && T[district] ? T[district].split(', ') : []);

const ALL = new Set(Object.keys(T).flatMap(thanasOf));
/** Is this the name of a listed thana, in any district? */
export const isThana = (name: string) => ALL.has(name);
