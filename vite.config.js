import tailwind from '@tailwindcss/vite'
export default { plugins:[tailwind()], server:{fs:{deny:['**/.env*','**/.git/**','**/server/**','**/api/**']}} }
