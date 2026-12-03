export type ItemCategory =
  | 'all'
  | 'food'
  | 'animals'
  | 'nature'
  | 'vehicles'
  | 'objects'
  | 'activities';

export interface MemoryItem {
  id: number;
  emoji: string;
  name: string;
  aliases: readonly string[];
  category: Exclude<ItemCategory, 'all'>;
  bg: string;
}

export const CATEGORY_META: Record<ItemCategory, { label: string; emoji: string }> = {
  all: { label: 'ทุกหมวดหมู่ (รวม 108 ภาพ)', emoji: '🌈' },
  food: { label: 'อาหารและผลไม้', emoji: '🍓' },
  animals: { label: 'สัตว์น่ารัก', emoji: '🐰' },
  nature: { label: 'ธรรมชาติและท้องฟ้า', emoji: '🌻' },
  vehicles: { label: 'ยานพาหนะ', emoji: '🚗' },
  objects: { label: 'ของใช้และออฟฟิศ', emoji: '🎒' },
  activities: { label: 'ดนตรีและกีฬา', emoji: '🎸' },
};

export const ITEM_POOL: readonly MemoryItem[] = [
  // ================= ผลไม้และอาหาร (1-14 เดิม + 61-72 ใหม่) =================
  { id: 1, emoji: '🍎', name: 'แอปเปิ้ล', aliases: ['แอปเปิล', 'แอปเปิ้ล', 'apple'], category: 'food', bg: 'bg-rose-50' },
  { id: 2, emoji: '🍌', name: 'กล้วย', aliases: ['กล้วย', 'กล้วยหอม', 'banana'], category: 'food', bg: 'bg-amber-50' },
  { id: 3, emoji: '🍉', name: 'แตงโม', aliases: ['แตงโม', 'watermelon'], category: 'food', bg: 'bg-emerald-50' },
  { id: 4, emoji: '🍓', name: 'สตรอว์เบอร์รี', aliases: ['สตรอว์เบอร์รี', 'สตรอเบอรี่', 'สตอเบอรี่', 'สตอเบอร์รี่', 'strawberry'], category: 'food', bg: 'bg-pink-50' },
  { id: 5, emoji: '🍍', name: 'สับปะรด', aliases: ['สับปะรด', 'สัปปะรด', 'pineapple'], category: 'food', bg: 'bg-yellow-50' },
  { id: 6, emoji: '🥑', name: 'อะโวคาโด', aliases: ['อะโวคาโด', 'อโวคาโด', 'avocado'], category: 'food', bg: 'bg-lime-50' },
  { id: 7, emoji: '🍕', name: 'พิซซ่า', aliases: ['พิซซ่า', 'พิซซา', 'pizza'], category: 'food', bg: 'bg-orange-50' },
  { id: 8, emoji: '🍔', name: 'แฮมเบอร์เกอร์', aliases: ['แฮมเบอร์เกอร์', 'เบอร์เกอร์', 'แฮมเบอเกอร์', 'burger'], category: 'food', bg: 'bg-amber-50' },
  { id: 9, emoji: '🍣', name: 'ซูชิ', aliases: ['ซูชิ', 'sushi'], category: 'food', bg: 'bg-rose-50' },
  { id: 10, emoji: '🍩', name: 'โดนัท', aliases: ['โดนัท', 'donut', 'doughnut'], category: 'food', bg: 'bg-pink-50' },
  { id: 11, emoji: '🍦', name: 'ไอศกรีม', aliases: ['ไอศกรีม', 'ไอติม', 'ไอศครีม', 'icecream'], category: 'food', bg: 'bg-sky-50' },
  { id: 12, emoji: '🎂', name: 'เค้กวันเกิด', aliases: ['เค้ก', 'เค้กวันเกิด', 'ขนมเค้ก', 'cake'], category: 'food', bg: 'bg-purple-50' },
  { id: 13, emoji: '☕', name: 'กาแฟ', aliases: ['กาแฟ', 'แก้วกาแฟ', 'coffee'], category: 'food', bg: 'bg-stone-100' },
  { id: 14, emoji: '🧋', name: 'ชานมไข่มุก', aliases: ['ชานม', 'ชานมไข่มุก', 'ไข่มุก', 'ชาไข่มุก', 'boba'], category: 'food', bg: 'bg-orange-50' },
  { id: 61, emoji: '🥭', name: 'มะม่วง', aliases: ['มะม่วง', 'mango'], category: 'food', bg: 'bg-yellow-50' },
  { id: 62, emoji: '🍇', name: 'องุ่น', aliases: ['องุ่น', 'grape', 'grapes'], category: 'food', bg: 'bg-purple-50' },
  { id: 63, emoji: '🥐', name: 'ครัวซองต์', aliases: ['ครัวซองต์', 'ครัวซอง', 'ขนมปัง', 'croissant'], category: 'food', bg: 'bg-amber-50' },
  { id: 64, emoji: '🍜', name: 'ราเมง', aliases: ['ราเมง', 'ราเมน', 'ก๋วยเตี๋ยว', 'บะหมี่', 'ramen', 'noodle'], category: 'food', bg: 'bg-orange-50' },
  { id: 65, emoji: '🌽', name: 'ข้าวโพด', aliases: ['ข้าวโพด', 'corn'], category: 'food', bg: 'bg-yellow-50' },
  { id: 66, emoji: '🍪', name: 'คุกกี้', aliases: ['คุกกี้', 'คุ้กกี้', 'cookie'], category: 'food', bg: 'bg-amber-50' },
  { id: 67, emoji: '🍿', name: 'ป๊อปคอร์น', aliases: ['ป๊อปคอร์น', 'ปอปคอร์น', 'ข้าวโพดคั่ว', 'popcorn'], category: 'food', bg: 'bg-rose-50' },
  { id: 68, emoji: '🧀', name: 'ชีส', aliases: ['ชีส', 'เนยแข็ง', 'cheese'], category: 'food', bg: 'bg-yellow-50' },

  // ================= สัตว์น่ารัก (15-28 เดิม + 69-78 ใหม่) =================
  { id: 15, emoji: '🐱', name: 'แมว', aliases: ['แมว', 'น้องแมว', 'cat'], category: 'animals', bg: 'bg-amber-50' },
  { id: 16, emoji: '🐶', name: 'สุนัข', aliases: ['หมา', 'สุนัข', 'น้องหมา', 'dog'], category: 'animals', bg: 'bg-orange-50' },
  { id: 17, emoji: '🐼', name: 'แพนด้า', aliases: ['แพนด้า', 'หมีแพนด้า', 'แพนดา', 'panda'], category: 'animals', bg: 'bg-slate-100' },
  { id: 18, emoji: '🐰', name: 'กระต่าย', aliases: ['กระต่าย', 'ต่าย', 'rabbit', 'bunny'], category: 'animals', bg: 'bg-pink-50' },
  { id: 19, emoji: '🦊', name: 'จิ้งจอก', aliases: ['จิ้งจอก', 'หมาจิ้งจอก', 'สุนัขจิ้งจอก', 'fox'], category: 'animals', bg: 'bg-orange-50' },
  { id: 20, emoji: '🐸', name: 'กบ', aliases: ['กบ', 'frog'], category: 'animals', bg: 'bg-emerald-50' },
  { id: 21, emoji: '🐧', name: 'เพนกวิน', aliases: ['เพนกวิน', 'นกเพนกวิน', 'แพนกวิน', 'penguin'], category: 'animals', bg: 'bg-sky-50' },
  { id: 22, emoji: '🐘', name: 'ช้าง', aliases: ['ช้าง', 'elephant'], category: 'animals', bg: 'bg-indigo-50' },
  { id: 23, emoji: '🦒', name: 'ยีราฟ', aliases: ['ยีราฟ', 'giraffe'], category: 'animals', bg: 'bg-yellow-50' },
  { id: 24, emoji: '🦋', name: 'ผีเสื้อ', aliases: ['ผีเสื้อ', 'butterfly'], category: 'animals', bg: 'bg-sky-50' },
  { id: 25, emoji: '🐝', name: 'ผึ้ง', aliases: ['ผึ้ง', 'bee'], category: 'animals', bg: 'bg-amber-50' },
  { id: 26, emoji: '🐢', name: 'เต่า', aliases: ['เต่า', 'turtle'], category: 'animals', bg: 'bg-lime-50' },
  { id: 27, emoji: '🐙', name: 'ปลาหมึก', aliases: ['ปลาหมึก', 'หมึก', 'octopus'], category: 'animals', bg: 'bg-rose-50' },
  { id: 28, emoji: '🐳', name: 'วาฬ', aliases: ['วาฬ', 'ปลาวาฬ', 'whale'], category: 'animals', bg: 'bg-cyan-50' },
  { id: 69, emoji: '🦁', name: 'สิงโต', aliases: ['สิงโต', 'lion'], category: 'animals', bg: 'bg-amber-50' },
  { id: 70, emoji: '🐻', name: 'หมี', aliases: ['หมี', 'น้องหมี', 'bear'], category: 'animals', bg: 'bg-stone-100' },
  { id: 71, emoji: '🐵', name: 'ลิง', aliases: ['ลิง', 'monkey'], category: 'animals', bg: 'bg-orange-50' },
  { id: 72, emoji: '🦉', name: 'นกฮูก', aliases: ['นกฮูก', 'ฮูก', 'owl'], category: 'animals', bg: 'bg-indigo-50' },
  { id: 73, emoji: '🐬', name: 'ปลาโลมา', aliases: ['โลมา', 'ปลาโลมา', 'dolphin'], category: 'animals', bg: 'bg-sky-50' },
  { id: 74, emoji: '🦄', name: 'ยูนิคอร์น', aliases: ['ยูนิคอร์น', 'ม้ายูนิคอร์น', 'unicorn'], category: 'animals', bg: 'bg-pink-50' },
  { id: 75, emoji: '🐑', name: 'แกะ', aliases: ['แกะ', 'น้องแกะ', 'sheep'], category: 'animals', bg: 'bg-slate-100' },
  { id: 76, emoji: '🦆', name: 'เป็ด', aliases: ['เป็ด', 'duck'], category: 'animals', bg: 'bg-lime-50' },
  { id: 77, emoji: '🦀', name: 'ปู', aliases: ['ปู', 'crab'], category: 'animals', bg: 'bg-rose-50' },
  { id: 78, emoji: '🦈', name: 'ฉลาม', aliases: ['ฉลาม', 'ปลาฉลาม', 'shark'], category: 'animals', bg: 'bg-cyan-50' },

  // ================= ธรรมชาติ (29-36 เดิม + 79-86 ใหม่) =================
  { id: 29, emoji: '🌻', name: 'ดอกทานตะวัน', aliases: ['ทานตะวัน', 'ดอกทานตะวัน', 'ดอกไม้', 'sunflower'], category: 'nature', bg: 'bg-yellow-50' },
  { id: 30, emoji: '🌵', name: 'กระบองเพชร', aliases: ['กระบองเพชร', 'แคคตัส', 'cactus'], category: 'nature', bg: 'bg-emerald-50' },
  { id: 31, emoji: '🌈', name: 'สายรุ้ง', aliases: ['สายรุ้ง', 'รุ้ง', 'รุ้งกินน้ำ', 'rainbow'], category: 'nature', bg: 'bg-sky-50' },
  { id: 32, emoji: '☀️', name: 'พระอาทิตย์', aliases: ['พระอาทิตย์', 'ดวงอาทิตย์', 'ตะวัน', 'sun'], category: 'nature', bg: 'bg-amber-50' },
  { id: 33, emoji: '🌙', name: 'พระจันทร์', aliases: ['พระจันทร์', 'ดวงจันทร์', 'จันทร์', 'moon'], category: 'nature', bg: 'bg-indigo-50' },
  { id: 34, emoji: '⭐', name: 'ดาว', aliases: ['ดาว', 'ดวงดาว', 'star'], category: 'nature', bg: 'bg-yellow-50' },
  { id: 35, emoji: '☁️', name: 'ก้อนเมฆ', aliases: ['เมฆ', 'ก้อนเมฆ', 'cloud'], category: 'nature', bg: 'bg-sky-50' },
  { id: 36, emoji: '☔', name: 'ร่ม', aliases: ['ร่ม', 'umbrella'], category: 'nature', bg: 'bg-purple-50' },
  { id: 79, emoji: '🌹', name: 'ดอกกุหลาบ', aliases: ['กุหลาบ', 'ดอกกุหลาบ', 'rose'], category: 'nature', bg: 'bg-rose-50' },
  { id: 80, emoji: '🌲', name: 'ต้นสน', aliases: ['ต้นสน', 'ต้นไม้', 'tree', 'pine'], category: 'nature', bg: 'bg-emerald-50' },
  { id: 81, emoji: '🌋', name: 'ภูเขาไฟ', aliases: ['ภูเขาไฟ', 'ภูเขา', 'volcano'], category: 'nature', bg: 'bg-orange-50' },
  { id: 82, emoji: '⚡', name: 'สายฟ้า', aliases: ['สายฟ้า', 'ฟ้าผ่า', 'lightning'], category: 'nature', bg: 'bg-yellow-50' },
  { id: 83, emoji: '❄️', name: 'เกล็ดหิมะ', aliases: ['หิมะ', 'เกล็ดหิมะ', 'snowflake', 'snow'], category: 'nature', bg: 'bg-cyan-50' },
  { id: 84, emoji: '🔥', name: 'เปลวไฟ', aliases: ['ไฟ', 'เปลวไฟ', 'กองไฟ', 'fire'], category: 'nature', bg: 'bg-orange-50' },
  { id: 85, emoji: '🍄', name: 'เห็ด', aliases: ['เห็ด', 'mushroom'], category: 'nature', bg: 'bg-rose-50' },
  { id: 86, emoji: '🍁', name: 'ใบเมเปิล', aliases: ['ใบไม้', 'ใบเมเปิล', 'ใบเมเปิ้ล', 'leaf'], category: 'nature', bg: 'bg-amber-50' },

  // ================= ยานพาหนะ (37-42 เดิม + 87-94 ใหม่) =================
  { id: 37, emoji: '🚗', name: 'รถยนต์', aliases: ['รถ', 'รถยนต์', 'รถเก๋ง', 'car'], category: 'vehicles', bg: 'bg-rose-50' },
  { id: 38, emoji: '✈️', name: 'เครื่องบิน', aliases: ['เครื่องบิน', 'บิน', 'airplane', 'plane'], category: 'vehicles', bg: 'bg-sky-50' },
  { id: 39, emoji: '🚀', name: 'จรวด', aliases: ['จรวด', 'rocket'], category: 'vehicles', bg: 'bg-indigo-50' },
  { id: 40, emoji: '🚲', name: 'จักรยาน', aliases: ['จักรยาน', 'รถจักรยาน', 'bike', 'bicycle'], category: 'vehicles', bg: 'bg-emerald-50' },
  { id: 41, emoji: '⛵', name: 'เรือใบ', aliases: ['เรือ', 'เรือใบ', 'boat', 'sailboat'], category: 'vehicles', bg: 'bg-cyan-50' },
  { id: 42, emoji: '🚂', name: 'รถไฟ', aliases: ['รถไฟ', 'หัวรถจักร', 'train'], category: 'vehicles', bg: 'bg-stone-100' },
  { id: 87, emoji: '🚑', name: 'รถพยาบาล', aliases: ['รถพยาบาล', 'แอมบูแลนซ์', 'ambulance'], category: 'vehicles', bg: 'bg-rose-50' },
  { id: 88, emoji: '🚒', name: 'รถดับเพลิง', aliases: ['รถดับเพลิง', 'ดับเพลิง', 'firetruck'], category: 'vehicles', bg: 'bg-orange-50' },
  { id: 89, emoji: '🚌', name: 'รถบัส', aliases: ['รถบัส', 'รถเมล์', 'รถโดยสาร', 'bus'], category: 'vehicles', bg: 'bg-amber-50' },
  { id: 90, emoji: '🚁', name: 'เฮลิคอปเตอร์', aliases: ['เฮลิคอปเตอร์', 'ฮอ', 'helicopter'], category: 'vehicles', bg: 'bg-sky-50' },
  { id: 91, emoji: '🛵', name: 'สกู๊ตเตอร์', aliases: ['สกู๊ตเตอร์', 'มอเตอร์ไซค์', 'มอไซค์', 'scooter'], category: 'vehicles', bg: 'bg-emerald-50' },
  { id: 92, emoji: '🚕', name: 'รถแท็กซี่', aliases: ['แท็กซี่', 'รถแท็กซี่', 'taxi'], category: 'vehicles', bg: 'bg-yellow-50' },
  { id: 93, emoji: '🛸', name: 'จานบิน', aliases: ['จานบิน', 'ยูเอฟโอ', 'ufo'], category: 'vehicles', bg: 'bg-purple-50' },
  { id: 94, emoji: '⚓', name: 'สมอเรือ', aliases: ['สมอ', 'สมอเรือ', 'anchor'], category: 'vehicles', bg: 'bg-indigo-50' },

  // ================= ของใช้และออฟฟิศ (43-57 เดิม + 95-102 ใหม่) =================
  { id: 43, emoji: '📱', name: 'โทรศัพท์มือถือ', aliases: ['มือถือ', 'โทรศัพท์', 'โทรศัพท์มือถือ', 'สมาร์ทโฟน', 'phone'], category: 'objects', bg: 'bg-slate-100' },
  { id: 44, emoji: '💻', name: 'โน้ตบุ๊ก', aliases: ['โน้ตบุ๊ก', 'โน๊ตบุ๊ค', 'คอม', 'คอมพิวเตอร์', 'แล็ปท็อป', 'laptop'], category: 'objects', bg: 'bg-sky-50' },
  { id: 45, emoji: '📷', name: 'กล้องถ่ายรูป', aliases: ['กล้อง', 'กล้องถ่ายรูป', 'camera'], category: 'objects', bg: 'bg-stone-100' },
  { id: 46, emoji: '🎧', name: 'หูฟัง', aliases: ['หูฟัง', 'เฮดโฟน', 'headphone', 'headphones'], category: 'objects', bg: 'bg-purple-50' },
  { id: 47, emoji: '⏰', name: 'นาฬิกาปลุก', aliases: ['นาฬิกา', 'นาฬิกาปลุก', 'alarm', 'clock'], category: 'objects', bg: 'bg-rose-50' },
  { id: 48, emoji: '💡', name: 'หลอดไฟ', aliases: ['หลอดไฟ', 'ไอเดีย', 'bulb', 'lightbulb'], category: 'objects', bg: 'bg-yellow-50' },
  { id: 49, emoji: '🔑', name: 'กุญแจ', aliases: ['กุญแจ', 'ลูกกุญแจ', 'key'], category: 'objects', bg: 'bg-amber-50' },
  { id: 50, emoji: '✂️', name: 'กรรไกร', aliases: ['กรรไกร', 'scissors'], category: 'objects', bg: 'bg-rose-50' },
  { id: 51, emoji: '✏️', name: 'ดินสอ', aliases: ['ดินสอ', 'pencil'], category: 'objects', bg: 'bg-amber-50' },
  { id: 52, emoji: '📚', name: 'หนังสือ', aliases: ['หนังสือ', 'สมุด', 'กองหนังสือ', 'book', 'books'], category: 'objects', bg: 'bg-indigo-50' },
  { id: 53, emoji: '🎒', name: 'กระเป๋าเป้', aliases: ['กระเป๋า', 'กระเป๋าเป้', 'เป้', 'backpack', 'bag'], category: 'objects', bg: 'bg-rose-50' },
  { id: 54, emoji: '🕶️', name: 'แว่นตากันแดด', aliases: ['แว่น', 'แว่นตา', 'แว่นกันแดด', 'แว่นตากันแดด', 'sunglasses'], category: 'objects', bg: 'bg-slate-100' },
  { id: 55, emoji: '👑', name: 'มงกุฎ', aliases: ['มงกุฎ', 'มงกุฏ', 'crown'], category: 'objects', bg: 'bg-yellow-50' },
  { id: 56, emoji: '🎁', name: 'กล่องของขวัญ', aliases: ['ของขวัญ', 'กล่องของขวัญ', 'gift'], category: 'objects', bg: 'bg-pink-50' },
  { id: 57, emoji: '🎈', name: 'ลูกโป่ง', aliases: ['ลูกโป่ง', 'balloon'], category: 'objects', bg: 'bg-rose-50' },
  { id: 95, emoji: '🔍', name: 'แว่นขยาย', aliases: ['แว่นขยาย', 'magnifier'], category: 'objects', bg: 'bg-sky-50' },
  { id: 96, emoji: '🧭', name: 'เข็มทิศ', aliases: ['เข็มทิศ', 'compass'], category: 'objects', bg: 'bg-amber-50' },
  { id: 97, emoji: '💎', name: 'เพชร', aliases: ['เพชร', 'อัญมณี', 'diamond'], category: 'objects', bg: 'bg-cyan-50' },
  { id: 98, emoji: '⏳', name: 'นาฬิกาทราย', aliases: ['นาฬิกาทราย', 'hourglass'], category: 'objects', bg: 'bg-amber-50' },
  { id: 99, emoji: '📅', name: 'ปฏิทิน', aliases: ['ปฏิทิน', 'calendar'], category: 'objects', bg: 'bg-rose-50' },
  { id: 100, emoji: '✉️', name: 'ซองจดหมาย', aliases: ['จดหมาย', 'ซองจดหมาย', 'envelope', 'mail'], category: 'objects', bg: 'bg-indigo-50' },
  { id: 101, emoji: '🪥', name: 'แปรงสีฟัน', aliases: ['แปรงสีฟัน', 'แปรง', 'toothbrush'], category: 'objects', bg: 'bg-sky-50' },
  { id: 102, emoji: '🔨', name: 'ค้อน', aliases: ['ค้อน', 'hammer'], category: 'objects', bg: 'bg-stone-100' },

  // ================= ดนตรีและกีฬา (58-60 เดิม + 103-108 ใหม่) =================
  { id: 58, emoji: '🎸', name: 'กีตาร์', aliases: ['กีตาร์', 'กีต้าร์', 'กีต้า', 'guitar'], category: 'activities', bg: 'bg-orange-50' },
  { id: 59, emoji: '⚽', name: 'ลูกฟุตบอล', aliases: ['ฟุตบอล', 'ลูกบอล', 'บอล', 'ลูกฟุตบอล', 'football', 'soccer'], category: 'activities', bg: 'bg-emerald-50' },
  { id: 60, emoji: '🏆', name: 'ถ้วยรางวัล', aliases: ['ถ้วยรางวัล', 'ถ้วย', 'รางวัล', 'trophy'], category: 'activities', bg: 'bg-amber-50' },
  { id: 103, emoji: '🎤', name: 'ไมโครโฟน', aliases: ['ไมค์', 'ไมโครโฟน', 'mic', 'microphone'], category: 'activities', bg: 'bg-purple-50' },
  { id: 104, emoji: '🥁', name: 'กลอง', aliases: ['กลอง', 'drum'], category: 'activities', bg: 'bg-rose-50' },
  { id: 105, emoji: '🎹', name: 'เปียโน', aliases: ['เปียโน', 'คีย์บอร์ด', 'piano'], category: 'activities', bg: 'bg-slate-100' },
  { id: 106, emoji: '🏀', name: 'บาสเกตบอล', aliases: ['บาส', 'บาสเกตบอล', 'ลูกบาส', 'basketball'], category: 'activities', bg: 'bg-orange-50' },
  { id: 107, emoji: '🏸', name: 'แบดมินตัน', aliases: ['แบดมินตัน', 'แบด', 'ไม้แบด', 'badminton'], category: 'activities', bg: 'bg-lime-50' },
  { id: 108, emoji: '🎮', name: 'จอยเกม', aliases: ['จอย', 'จอยเกม', 'เกม', 'คอนโทรลเลอร์', 'gamepad'], category: 'activities', bg: 'bg-indigo-50' },
];
