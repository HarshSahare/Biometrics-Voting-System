import dotenv from "dotenv";
import connectDB from "../config/database.js";
import Candidate from "../models/Candidate.js";
import User from "../models/User.js";
import Party from "../models/Party.js";
import Position from "../models/Position.js";

dotenv.config();

const sampleCandidates = [
  {
    name: "John Anderson",
    party: "Democratic Party",
    position: "President",
    description:
      "Experienced leader with 20 years in public service. Focuses on healthcare reform, economic growth, and environmental protection.",
    imageUrl:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=300&fit=crop&crop=face",
  },
  {
    name: "Sarah Mitchell",
    party: "Republican Party",
    position: "President",
    description:
      "Former governor with strong business background. Champions fiscal responsibility, job creation, and national security.",
    imageUrl:
      "https://images.unsplash.com/photo-1494790108755-2616b2e82b4c?w=300&h=300&fit=crop&crop=face",
  },
  {
    name: "Robert Chen",
    party: "Independent",
    position: "President",
    description:
      "Tech entrepreneur turned politician. Advocates for digital innovation, education reform, and government transparency.",
    imageUrl:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&h=300&fit=crop&crop=face",
  },
  {
    name: "Maria Rodriguez",
    party: "Democratic Party",
    position: "Mayor",
    description:
      "Civil rights attorney and former state senator. Committed to social justice, education funding, and infrastructure development.",
    imageUrl:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=300&h=300&fit=crop&crop=face",
  },
  {
    name: "David Thompson",
    party: "Republican Party",
    position: "Mayor",
    description:
      "Small business owner and community leader. Focuses on reducing regulations, supporting local businesses, and improving rural infrastructure.",
    imageUrl:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&h=300&fit=crop&crop=face",
  },
  {
    name: "Lisa Johnson",
    party: "Democratic Party",
    position: "Governor",
    description:
      "Former city council member with urban planning expertise. Prioritizes affordable housing, public transportation, and community development.",
    imageUrl:
      "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=300&h=300&fit=crop&crop=face",
  },
  {
    name: "Michael Brown",
    party: "Republican Party",
    position: "Governor",
    description:
      "Retired police chief with extensive public safety experience. Advocates for law enforcement support, crime reduction, and neighborhood safety.",
    imageUrl:
      "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=300&h=300&fit=crop&crop=face",
  },
  {
    name: "Jennifer Kim",
    party: "Green Party",
    position: "Governor",
    description:
      "Environmental scientist and community activist. Champions sustainable development, clean energy initiatives, and green infrastructure.",
    imageUrl:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&h=300&fit=crop&crop=face",
  },
];

const sampleAdminUser = {
  firstName: "Election",
  lastName: "Administrator",
  email: "admin@gov.voting",
  password: "Admin@123",
  phone: "+1234567890",
  dateOfBirth: new Date("1980-01-01"),
  nationalId: "ADMIN001",
  role: "admin" as const,
  emailVerified: true,
  phoneVerified: true,
  isEligibleToVote: true,
};

const sampleSuperAdmin = {
  firstName: "Super",
  lastName: "Administrator",
  email: "superadmin@gov.voting",
  password: "SuperAdminPass123!",
  phone: "+1234567891",
  dateOfBirth: new Date("1975-01-01"),
  nationalId: "SUPERADMIN001",
  role: "super_admin" as const,
  emailVerified: true,
  phoneVerified: true,
  isEligibleToVote: true,
};

const sampleParties = [
  {
    name: "Democratic Party",
    abbreviation: "DEM",
    description:
      "Progressive policies focused on social justice, environmental protection, and economic equality.",
    color: "#1E3A8A", // Blue
    logoUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/DemocraticLogo.svg/200px-DemocraticLogo.svg.png",
  },
  {
    name: "Republican Party",
    abbreviation: "GOP",
    description:
      "Conservative policies emphasizing fiscal responsibility, free markets, and traditional values.",
    color: "#DC2626", // Red
    logoUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Elephantlogo.svg/200px-Elephantlogo.svg.png",
  },
  {
    name: "Green Party",
    abbreviation: "GRN",
    description:
      "Environmental sustainability, social justice, and grassroots democracy.",
    color: "#059669", // Green
    logoUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Green_sunflower.svg/200px-Green_sunflower.svg.png",
  },
  {
    name: "Independent",
    abbreviation: "IND",
    description:
      "Non-partisan candidates focused on practical solutions and community needs.",
    color: "#6B7280", // Gray
    logoUrl: null,
  },
  {
    name: "Libertarian Party",
    abbreviation: "LIB",
    description:
      "Maximum individual liberty and minimal government intervention.",
    color: "#F59E0B", // Yellow
    logoUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/Libertarian_Party_Torch_Eagle.svg/200px-Libertarian_Party_Torch_Eagle.svg.png",
  },
];

const samplePositions = [
  {
    title: "President",
    description:
      "Chief executive officer of the nation, responsible for implementing and enforcing laws.",
    level: "federal" as const,
    category: "executive" as const,
    maxCandidates: 15,
    votingOrder: 1,
  },
  {
    title: "Governor",
    description:
      "Chief executive officer of the state, responsible for state-level governance.",
    level: "state" as const,
    category: "executive" as const,
    maxCandidates: 10,
    votingOrder: 2,
  },
  {
    title: "Mayor",
    description:
      "Chief executive officer of the city, responsible for local governance and services.",
    level: "local" as const,
    category: "executive" as const,
    maxCandidates: 8,
    votingOrder: 3,
  },
  {
    title: "Senator",
    description:
      "Representative in the upper chamber of the legislature, serving statewide constituencies.",
    level: "federal" as const,
    category: "legislative" as const,
    maxCandidates: 12,
    votingOrder: 4,
  },
  {
    title: "Sheriff",
    description:
      "Chief law enforcement officer for the county, responsible for public safety.",
    level: "local" as const,
    category: "other" as const,
    maxCandidates: 6,
    votingOrder: 5,
  },
];

async function seedDatabase() {
  try {
    console.log("🌱 Starting database seeding...");

    // Connect to database
    await connectDB();

    // Clear existing data (optional - comment out in production)
    console.log("🧹 Clearing existing data...");
    await Candidate.deleteMany({});
    await Party.deleteMany({});
    await Position.deleteMany({});

    // Don't delete users automatically for safety
    await User.deleteMany({});

    // Create admin user if it doesn't exist
    let adminUserId: string;
    const existingAdmin = await User.findOne({ email: sampleAdminUser.email });
    if (!existingAdmin) {
      console.log("👤 Creating admin user...");
      const adminUser = new User(sampleAdminUser);
      await adminUser.save();
      adminUserId = (adminUser._id as any).toString();
      console.log("✅ Admin user created");
      console.log("📧 Admin email: admin@gov.voting");
      console.log("🔑 Admin password: " + sampleAdminUser.password);
    } else {
      adminUserId = (existingAdmin._id as any).toString();
      console.log("👤 Admin user already exists");
    }

    // Create super admin user if it doesn't exist
    const existingSuperAdmin = await User.findOne({
      email: sampleSuperAdmin.email,
    });
    if (!existingSuperAdmin) {
      console.log("👑 Creating super admin user...");
      const superAdminUser = new User(sampleSuperAdmin);
      await superAdminUser.save();
      console.log("✅ Super admin user created");
      console.log("📧 Super admin email: superadmin@gov.voting");
      console.log("🔑 Super admin password: " + sampleSuperAdmin.password);
    } else {
      console.log("👑 Super admin user already exists");
    }

    // Seed parties
    console.log("🏛️ Creating political parties...");
    const partiesWithCreator = sampleParties.map((party) => ({
      ...party,
      createdBy: adminUserId,
    }));
    const parties = await Party.insertMany(partiesWithCreator);
    console.log(`✅ Created ${parties.length} political parties`);

    // Seed positions
    console.log("🏆 Creating electoral positions...");
    const positionsWithCreator = samplePositions.map((position) => ({
      ...position,
      createdBy: adminUserId,
    }));
    const positions = await Position.insertMany(positionsWithCreator);
    console.log(`✅ Created ${positions.length} electoral positions`);

    // Seed candidates
    console.log("👥 Creating sample candidates...");
    const candidates = await Candidate.insertMany(sampleCandidates);
    console.log(`✅ Created ${candidates.length} candidates`);

    // Display summary
    console.log("\n📊 Database Seeding Summary:");
    console.log("────────────────────────────");

    // Party summary
    const totalParties = await Party.countDocuments();
    const activeParties = await Party.countDocuments({ isActive: true });
    console.log(`Political parties: ${totalParties} (${activeParties} active)`);

    // Position summary
    const totalPositions = await Position.countDocuments();
    const activePositions = await Position.countDocuments({ isActive: true });
    console.log(
      `Electoral positions: ${totalPositions} (${activePositions} active)`
    );

    // Candidate summary
    const candidatesByPosition = await Candidate.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: "$position", count: { $sum: 1 } } },
    ]);

    console.log("\nCandidates by position:");
    candidatesByPosition.forEach((pos) => {
      console.log(`  ${pos._id}: ${pos.count} candidates`);
    });

    // User summary
    const totalUsers = await User.countDocuments();
    const adminUsers = await User.countDocuments({
      role: { $in: ["admin", "super_admin"] },
    });
    const regularUsers = await User.countDocuments({ role: "user" });
    const verifiedUsers = await User.countDocuments({
      emailVerified: true,
      phoneVerified: true,
      role: "user",
    });
    const eligibleVoters = await User.countDocuments({
      isEligibleToVote: true,
      role: "user",
    });

    console.log(`\nUsers: ${totalUsers} total`);
    console.log(`  Admin users: ${adminUsers}`);
    console.log(`  Regular users: ${regularUsers}`);
    console.log(`  Verified users: ${verifiedUsers}`);
    console.log(`  Eligible voters: ${eligibleVoters}`);

    console.log("\n🎉 Database seeding completed successfully!");
    console.log("\n📝 Next steps:");
    console.log("1. Start the server: npm run dev");
    console.log("2. Register a new user via API");
    console.log("3. User verifies email and phone number");
    console.log("4. User uploads biometric image via /api/auth/retina/upload");
    console.log(
      "5. Admin reviews and approves biometric via /api/admin/biometric/pending"
    );
    console.log(
      "6. Admin approves user for voting eligibility via /api/admin/users/:userId/approve-voting"
    );
    console.log("7. User can now vote for candidates");
    console.log("\n🔐 Admin Access:");
    console.log("Admin Dashboard: GET /api/admin/dashboard/stats");
    console.log("Manage Users: GET /api/admin/users");
    console.log("Manage Parties: GET /api/admin/parties");
    console.log("Manage Positions: GET /api/admin/positions");
    console.log("Biometric Submissions: GET /api/admin/biometric/pending");
    console.log("Review Biometric: GET /api/admin/biometric/submission/:id");
    console.log(
      "Approve/Reject: POST /api/admin/biometric/submission/:id/approve|reject"
    );
    console.log("Audit Logs: GET /api/admin/audit-logs");
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run the seeding function
seedDatabase();
