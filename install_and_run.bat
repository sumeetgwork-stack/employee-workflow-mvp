@echo off
echo ========================================================
echo Installing Root Dependencies...
npm install

echo ========================================================
echo Installing Backend Dependencies...
cd backend
npm install express sqlite3 cors dotenv @google/genai --save
cd ..

echo ========================================================
echo Installing Frontend Dependencies...
cd frontend
npm install
npm install -D tailwindcss postcss autoprefixer
cd ..

echo ========================================================
echo Seeding Demo Scenario Database...
node backend/db/seed.js

echo ========================================================
echo Environment setup completed!
echo.
echo Make sure you add your GEMINI_API_KEY into backend/.env (if starting the AI server explicitly).
echo You can run the application by typing:
echo npm run dev
echo ========================================================
pause
