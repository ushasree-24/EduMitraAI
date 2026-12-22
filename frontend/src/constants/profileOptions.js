export const STATE_DISTRICTS = {
  Telangana: [
    'Adilabad',
    'Bhadradri Kothagudem',
    'Hanumakonda',
    'Hyderabad',
    'Jagtial',
    'Jangaon',
    'Jayashankar Bhupalpally',
    'Jogulamba Gadwal',
    'Kamareddy',
    'Karimnagar',
    'Khammam',
    'Kumuram Bheem Asifabad',
    'Mahabubabad',
    'Mahabubnagar',
    'Mancherial',
    'Medak',
    'Medchal-Malkajgiri',
    'Mulugu',
    'Nagarkurnool',
    'Nalgonda',
    'Narayanpet',
    'Nirmal',
    'Nizamabad',
    'Peddapalli',
    'Rajanna Sircilla',
    'Rangareddy',
    'Sangareddy',
    'Siddipet',
    'Suryapet',
    'Vikarabad',
    'Wanaparthy',
    'Warangal',
    'Yadadri Bhuvanagiri',
  ],
  'Andhra Pradesh': [
    'Anantapur',
    'Chittoor',
    'East Godavari',
    'Guntur',
    'Kadapa',
    'Kakinada',
    'Krishna',
    'Kurnool',
    'Nellore',
    'NTR (Vijayawada)',
    'Prakasam',
    'Srikakulam',
    'Tirupati',
    'Visakhapatnam',
    'Vizianagaram',
    'West Godavari',
  ],
  Karnataka: [
    'Bagalkot',
    'Ballari',
    'Belagavi',
    'Bengaluru Rural',
    'Bengaluru Urban',
    'Bidar',
    'Dakshina Kannada',
    'Davanagere',
    'Dharwad',
    'Hassan',
    'Kalaburagi',
    'Mysuru',
    'Shivamogga',
    'Tumakuru',
    'Udupi',
  ],
  Maharashtra: [
    'Ahmednagar',
    'Amravati',
    'Chhatrapati Sambhajinagar',
    'Kolhapur',
    'Mumbai City',
    'Mumbai Suburban',
    'Nagpur',
    'Nashik',
    'Pune',
    'Solapur',
    'Thane',
  ],
  'Tamil Nadu': [
    'Chennai',
    'Coimbatore',
    'Erode',
    'Kanchipuram',
    'Madurai',
    'Salem',
    'Thanjavur',
    'Tiruchirappalli',
    'Tirunelveli',
    'Vellore',
  ],
  Delhi: ['Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'South Delhi', 'West Delhi'],
  Gujarat: ['Ahmedabad', 'Bhavnagar', 'Gandhinagar', 'Jamnagar', 'Rajkot', 'Surat', 'Vadodara'],
  Kerala: ['Ernakulam', 'Kannur', 'Kollam', 'Kottayam', 'Kozhikode', 'Malappuram', 'Thiruvananthapuram', 'Thrissur'],
  'Madhya Pradesh': ['Bhopal', 'Gwalior', 'Indore', 'Jabalpur', 'Rewa', 'Sagar', 'Ujjain'],
  Odisha: ['Balasore', 'Berhampur', 'Bhubaneswar', 'Cuttack', 'Puri', 'Rourkela', 'Sambalpur'],
  Punjab: ['Amritsar', 'Bathinda', 'Jalandhar', 'Ludhiana', 'Mohali', 'Patiala'],
  Rajasthan: ['Ajmer', 'Alwar', 'Bikaner', 'Jaipur', 'Jodhpur', 'Kota', 'Udaipur'],
  'Uttar Pradesh': ['Agra', 'Aligarh', 'Ayodhya', 'Ghaziabad', 'Gorakhpur', 'Kanpur', 'Lucknow', 'Noida', 'Prayagraj', 'Varanasi'],
  'West Bengal': ['Asansol', 'Darjeeling', 'Durgapur', 'Howrah', 'Kolkata', 'Siliguri'],
  Bihar: ['Bhagalpur', 'Darbhanga', 'Gaya', 'Muzaffarpur', 'Patna'],
  Jharkhand: ['Bokaro', 'Dhanbad', 'Hazaribagh', 'Jamshedpur', 'Ranchi'],
  Assam: ['Dibrugarh', 'Guwahati', 'Jorhat', 'Silchar', 'Tezpur'],
  Chhattisgarh: ['Bhilai', 'Bilaspur', 'Durg', 'Korba', 'Raipur'],
  Haryana: ['Ambala', 'Faridabad', 'Gurugram', 'Hisar', 'Karnal', 'Panipat', 'Rohtak'],
  'Himachal Pradesh': ['Dharamshala', 'Hamirpur', 'Mandi', 'Shimla', 'Solan'],
  Uttarakhand: ['Dehradun', 'Haridwar', 'Nainital', 'Roorkee', 'Udham Singh Nagar'],
  Goa: ['North Goa', 'South Goa'],
};

export const INDIAN_STATES = Object.keys(STATE_DISTRICTS);

export const CATEGORY_OPTIONS = [
  'General / OC',
  'OBC',
  'BC-A',
  'BC-B',
  'BC-C',
  'BC-D',
  'BC-E',
  'EWS',
  'SC',
  'ST',
  'Minority',
];

export const EDUCATION_LEVEL_OPTIONS = [
  'PhD / Doctoral',
  'Postgraduate',
  'Undergraduate',
  'Diploma / Polytechnic',
  'Class 11-12 / Intermediate',
  'Class 10 / High School',
];

export const COURSES_BY_EDUCATION_LEVEL = {
  'PhD / Doctoral': ['PhD', 'M.Phil', 'Post-Doctoral Research'],
  Postgraduate: ['M.Tech', 'M.E.', 'M.Sc', 'MBA', 'MCA', 'M.Com', 'M.A.', 'M.Pharm'],
  Undergraduate: ['B.Tech', 'B.E.', 'B.Sc', 'B.Com', 'B.A.', 'BBA', 'BCA', 'MBBS', 'B.Pharm', 'LLB'],
  'Diploma / Polytechnic': ['Polytechnic Diploma', 'ITI / Vocational', 'D.Pharm'],
  'Class 11-12 / Intermediate': ['General / Not Applicable'],
  'Class 10 / High School': ['General / Not Applicable'],
};

export const COURSE_GROUPS = [
  { category: 'PhD / Doctoral', courses: COURSES_BY_EDUCATION_LEVEL['PhD / Doctoral'] },
  { category: 'Postgraduate', courses: COURSES_BY_EDUCATION_LEVEL.Postgraduate },
  { category: 'Undergraduate', courses: COURSES_BY_EDUCATION_LEVEL.Undergraduate },
  { category: 'Diploma / Polytechnic', courses: COURSES_BY_EDUCATION_LEVEL['Diploma / Polytechnic'] },
];

export const COURSE_OPTIONS = COURSE_GROUPS.flatMap((g) => g.courses);

export function getCoursesForEducationLevel(educationLevel) {
  const trimmed = (educationLevel || '').trim().toLowerCase();
  if (!trimmed) return COURSE_OPTIONS;
  if (trimmed.includes('phd') || trimmed.includes('doctoral')) return COURSES_BY_EDUCATION_LEVEL['PhD / Doctoral'];
  if (trimmed.includes('postgraduate') || trimmed === 'pg') return COURSES_BY_EDUCATION_LEVEL.Postgraduate;
  if (trimmed.includes('undergraduate') || trimmed === 'ug') return COURSES_BY_EDUCATION_LEVEL.Undergraduate;
  if (trimmed.includes('diploma') || trimmed.includes('polytechnic') || trimmed.includes('iti')) {
    return COURSES_BY_EDUCATION_LEVEL['Diploma / Polytechnic'];
  }
  if (trimmed.includes('intermediate') || trimmed.includes('11-12') || trimmed.includes('12')) {
    return COURSES_BY_EDUCATION_LEVEL['Class 11-12 / Intermediate'];
  }
  if (trimmed.includes('10') || trimmed.includes('high school') || trimmed.includes('secondary')) {
    return COURSES_BY_EDUCATION_LEVEL['Class 10 / High School'];
  }
  return COURSE_OPTIONS;
}

export const BRANCH_OPTIONS = [
  'Computer Science & Engineering (CSE)',
  'Artificial Intelligence & ML (AIML)',
  'Data Science',
  'Electronics & Communication (ECE)',
  'Electrical & Electronics (EEE)',
  'Mechanical Engineering',
  'Civil Engineering',
  'Information Technology (IT)',
  'Chemical Engineering',
  'Biotechnology',
  'Mathematics & Computing',
  'Commerce / Finance',
  'Arts & Humanities',
  'General / Not Applicable',
];

export const ACADEMIC_YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
  'Final Year',
  'Completed / Graduated',
];

export const GENDER_OPTIONS = ['Female', 'Male', 'Non-Binary', 'Prefer not to say'];

export function matchOptionValue(rawValue, options, aliases = {}) {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return '';
  const compact = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (aliases[compact]) return aliases[compact];
  const exact = options.find((opt) => opt.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;
  const fuzzy = options.find((opt) => opt.toLowerCase().replace(/[^a-z0-9]/g, '') === compact);
  return fuzzy || trimmed;
}
