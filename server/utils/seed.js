import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Checkpoint from '../models/Checkpoint.js';
import Vehicle from '../models/Vehicle.js';
import Journey from '../models/Journey.js';
import Scan from '../models/Scan.js';
import Alert from '../models/Alert.js';
import EmergencyCase from '../models/EmergencyCase.js';
import GPSLocation from '../models/GPSLocation.js';
import { connectDB, closeDB } from '../config/db.js';

dotenv.config();

export const seedDatabase = async () => {
  try {
    console.log('[Seed] Clearing existing collections...');
    await Promise.all([
      User.deleteMany({}),
      Checkpoint.deleteMany({}),
      Vehicle.deleteMany({}),
      Journey.deleteMany({}),
      Scan.deleteMany({}),
      Alert.deleteMany({}),
      EmergencyCase.deleteMany({}),
      GPSLocation.deleteMany({}),
    ]);

    console.log('[Seed] Seeding Checkpoints...');
    const checkpoints = await Checkpoint.create([
      {
        checkpointName: 'Bandipur North Gate (Entry/Exit)',
        checkpointCode: 'CP-B01',
        location: 'Northern Biosphere Reserve Highway, KM 14',
        latitude: 11.6654,
        longitude: 76.6285,
        checkpointType: 'Entry',
        contactNumber: '+91 98451 10001',
        isActive: true,
      },
      {
        checkpointName: 'Mudumalai Valley Crossing',
        checkpointCode: 'CP-M02',
        location: 'Mid-Forest Ghat Road Junction, Sector 4',
        latitude: 11.5642,
        longitude: 76.5341,
        checkpointType: 'Intermediate',
        contactNumber: '+91 98451 10002',
        isActive: true,
      },
      {
        checkpointName: 'Moyar River Outpost',
        checkpointCode: 'CP-R03',
        location: 'East Wildlife Corridor, River Bridge',
        latitude: 11.5971,
        longitude: 76.6908,
        checkpointType: 'Intermediate',
        contactNumber: '+91 98451 10003',
        isActive: true,
      },
      {
        checkpointName: 'Gudalur South Border Gate',
        checkpointCode: 'CP-G04',
        location: 'Southern Foothills Terminal, Post 9',
        latitude: 11.5058,
        longitude: 76.4952,
        checkpointType: 'Exit',
        contactNumber: '+91 98451 10004',
        isActive: true,
      },
      {
        checkpointName: 'Ooty Ridge Hill Checkpoint',
        checkpointCode: 'CP-O05',
        location: 'Upper Ghat Mountain Pass, Elevation 2200m',
        latitude: 11.4102,
        longitude: 76.6953,
        checkpointType: 'Intermediate',
        contactNumber: '+91 98451 10005',
        isActive: true,
      },
    ]);

    const [cpNorth, cpMudu, cpRiver, cpSouth, cpOoty] = checkpoints;

    console.log('[Seed] Seeding Users with Role Accounts...');
    const policeOfficer = await User.create({
      name: 'Inspector Rajesh Kumar',
      email: 'police@resqtrack.gov',
      password: 'Password123',
      role: 'police',
      badgeNumber: 'POL-4402',
      contactPhone: '+91 94440 22001',
      isActive: true,
    });

    const staffMember1 = await User.create({
      name: 'Officer Sunita Verma',
      email: 'staff@resqtrack.gov',
      password: 'Password123',
      role: 'checkpoint',
      assignedCheckpoint: cpNorth._id,
      badgeNumber: 'STF-1021',
      contactPhone: '+91 94440 22002',
      isActive: true,
    });

    const staffMember2 = await User.create({
      name: 'Ranger Karthik Nair',
      email: 'staff2@resqtrack.gov',
      password: 'Password123',
      role: 'checkpoint',
      assignedCheckpoint: cpSouth._id,
      badgeNumber: 'STF-1022',
      contactPhone: '+91 94440 22003',
      isActive: true,
    });

    const rescueLead = await User.create({
      name: 'Commander Vikram Singh',
      email: 'rescue@resqtrack.gov',
      password: 'Password123',
      role: 'rescue',
      badgeNumber: 'RESQ-ALPHA',
      contactPhone: '+91 94440 22004',
      isActive: true,
    });

    const rescueSupport = await User.create({
      name: 'Dr. Ananya Roy',
      email: 'rescue2@resqtrack.gov',
      password: 'Password123',
      role: 'rescue',
      badgeNumber: 'RESQ-BRAVO',
      contactPhone: '+91 94440 22005',
      isActive: true,
    });

    // Update checkpoint assigned staff
    cpNorth.assignedStaff = [staffMember1._id];
    await cpNorth.save();
    cpSouth.assignedStaff = [staffMember2._id];
    await cpSouth.save();

    console.log('[Seed] Seeding Sample Vehicles...');
    const vehicles = await Vehicle.create([
      {
        registrationNumber: 'KA-04-ME-2041',
        vehicleType: 'SUV',
        vehicleModel: 'Mahindra Scorpio-N',
        ownerName: 'Arjun Sen',
        driverName: 'Arjun Sen',
        contactNumber: '+91 98801 44552',
        driverMobile: '+91 98801 44552',
        passengerCount: 4,
        passengerDetails: [{ name: 'Meera Sen', contact: '+91 98801 44553' }],
        notes: 'Silver Mahindra Scorpio. Family tourists traveling to hill viewpoints.',
      },
      {
        registrationNumber: 'KL-11-BH-9823',
        vehicleType: 'Jeep',
        vehicleModel: 'Mahindra Thar 4x4',
        ownerName: 'Mathew Thomas',
        driverName: 'Mathew Thomas',
        contactNumber: '+91 97455 11223',
        driverMobile: '+91 97455 11223',
        passengerCount: 2,
        notes: 'Green Thar 4x4. Registered for wildlife landscape photography.',
      },
      {
        registrationNumber: 'TN-38-AF-4512',
        vehicleType: 'Car',
        vehicleModel: 'Hyundai Creta',
        ownerName: 'Priya Sundaram',
        driverName: 'Priya Sundaram',
        contactNumber: '+91 98942 99001',
        driverMobile: '+91 98942 99001',
        passengerCount: 3,
        notes: 'White Hyundai Creta. University field ecology researchers.',
      },
      {
        registrationNumber: 'MH-12-PQ-7711',
        vehicleType: 'Motorcycle',
        vehicleModel: 'Royal Enfield Himalayan',
        ownerName: 'Rohan Deshmukh',
        driverName: 'Rohan Deshmukh',
        contactNumber: '+91 99220 33441',
        driverMobile: '+91 99220 33441',
        passengerCount: 1,
        notes: 'Royal Enfield Himalayan. Solo cross-ghat traveler.',
      },
    ]);

    const [vActive, vOverdue, vCase, vCompleted] = vehicles;

    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const sixHoursAgo = new Date(now.getTime() - 6 * 60 * 60 * 1000);
    const eightHoursAgo = new Date(now.getTime() - 8 * 60 * 60 * 1000);

    console.log('[Seed] Seeding Journeys & Checkpoint Scans...');

    // 1. ACTIVE Journey (KA-04-ME-2041 entered 2 hours ago, return due in 3 hours)
    const activeReturnTime = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    const journeyActive = await Journey.create({
      journeyCode: `JRN-${now.getFullYear()}-0001`,
      vehicle: vActive._id,
      entryCheckpoint: cpNorth._id,
      expectedExitCheckpoint: cpSouth._id,
      entryTime: twoHoursAgo,
      expectedReturnTime: activeReturnTime,
      status: 'ACTIVE',
      gpsStatus: 'NOT_STARTED',
      lastRecordedCheckpoint: cpMudu._id,
      lastRecordedTime: new Date(now.getTime() - 45 * 60 * 1000),
      lastKnownLocation: {
        latitude: null,
        longitude: null,
        isGpsExact: false,
        recordedAt: null,
      },
      purposeOfVisit: 'Tourism & Hill Stations',
      scannedBy: staffMember1._id,
    });

    await Scan.create([
      {
        vehicle: vActive._id,
        journey: journeyActive._id,
        checkpoint: cpNorth._id,
        scanType: 'ENTRY',
        timestamp: twoHoursAgo,
        latitude: cpNorth.latitude,
        longitude: cpNorth.longitude,
        isGpsExact: false,
        scannedBy: staffMember1._id,
        notes: 'Entry processed at North Gate',
      },
      {
        vehicle: vActive._id,
        journey: journeyActive._id,
        checkpoint: cpMudu._id,
        scanType: 'INTERMEDIATE',
        timestamp: new Date(now.getTime() - 45 * 60 * 1000),
        latitude: cpMudu.latitude,
        longitude: cpMudu.longitude,
        isGpsExact: false,
        scannedBy: staffMember1._id,
        notes: 'Mid-point passage verified at Mudumalai',
      },
    ]);

    // 2. OVERDUE Journey (KL-11-BH-9823 entered 6 hours ago, return due 1 hour ago)
    const overdueDeadline = new Date(now.getTime() - 60 * 60 * 1000); // 1 hour overdue
    const journeyOverdue = await Journey.create({
      journeyCode: `JRN-${now.getFullYear()}-0002`,
      vehicle: vOverdue._id,
      entryCheckpoint: cpNorth._id,
      expectedExitCheckpoint: cpNorth._id,
      entryTime: sixHoursAgo,
      expectedReturnTime: overdueDeadline,
      status: 'OVERDUE',
      gpsStatus: 'NOT_STARTED',
      lastRecordedCheckpoint: cpRiver._id,
      lastRecordedTime: new Date(now.getTime() - 2.5 * 60 * 60 * 1000),
      lastKnownLocation: {
        latitude: null,
        longitude: null,
        isGpsExact: false,
        recordedAt: null,
      },
      purposeOfVisit: 'Wildlife Photography',
      scannedBy: staffMember1._id,
    });

    await Scan.create([
      {
        vehicle: vOverdue._id,
        journey: journeyOverdue._id,
        checkpoint: cpNorth._id,
        scanType: 'ENTRY',
        timestamp: sixHoursAgo,
        latitude: cpNorth.latitude,
        longitude: cpNorth.longitude,
        scannedBy: staffMember1._id,
      },
      {
        vehicle: vOverdue._id,
        journey: journeyOverdue._id,
        checkpoint: cpRiver._id,
        scanType: 'INTERMEDIATE',
        timestamp: new Date(now.getTime() - 2.5 * 60 * 60 * 1000),
        latitude: cpRiver.latitude,
        longitude: cpRiver.longitude,
        scannedBy: staffMember1._id,
      },
    ]);

    // Create automatic alert for this overdue vehicle
    const alertOverdue = await Alert.create({
      vehicle: vOverdue._id,
      journey: journeyOverdue._id,
      alertType: 'OVERDUE',
      priority: 'HIGH',
      description: `Verification Alert: Vehicle KL-11-BH-9823 entered via Bandipur North Gate has exceeded scheduled return time (${overdueDeadline.toLocaleTimeString()}). Last recorded at Moyar River Outpost. Please check driver contact or send patrol.`,
      status: 'OPEN',
      lastKnownCheckpoint: cpRiver._id,
      assignedOfficer: policeOfficer._id,
    });

    // 3. EMERGENCY CASE Journey (TN-38-AF-4512 broke down / stranded in mountain pass)
    const journeyCase = await Journey.create({
      journeyCode: `JRN-${now.getFullYear()}-0003`,
      vehicle: vCase._id,
      entryCheckpoint: cpNorth._id,
      expectedExitCheckpoint: cpSouth._id,
      entryTime: eightHoursAgo,
      expectedReturnTime: new Date(now.getTime() - 3 * 60 * 60 * 1000),
      status: 'OVERDUE',
      gpsStatus: 'DISCONNECTED',
      lastRecordedCheckpoint: cpOoty._id,
      lastRecordedTime: new Date(now.getTime() - 4 * 60 * 60 * 1000),
      lastKnownLocation: {
        latitude: cpOoty.latitude + 0.015,
        longitude: cpOoty.longitude - 0.012,
        accuracy: 18,
        isGpsExact: true, // Last recorded mobile GPS coordinate before signal loss
        recordedAt: new Date(now.getTime() - 30 * 60 * 1000),
      },
      destination: 'Ooty Upper Mountain Pass',
      purposeOfVisit: 'Research Team Fieldwork',
      scannedBy: staffMember1._id,
    });

    await GPSLocation.create([
      {
        vehicle: vCase._id,
        journey: journeyCase._id,
        latitude: cpOoty.latitude + 0.005,
        longitude: cpOoty.longitude - 0.004,
        accuracy: 22,
        timestamp: new Date(now.getTime() - 90 * 60 * 1000),
        source: 'DRIVER_MOBILE',
      },
      {
        vehicle: vCase._id,
        journey: journeyCase._id,
        latitude: cpOoty.latitude + 0.015,
        longitude: cpOoty.longitude - 0.012,
        accuracy: 18,
        timestamp: new Date(now.getTime() - 30 * 60 * 1000),
        source: 'DRIVER_MOBILE',
      },
    ]);

    await Scan.create({
      vehicle: vCase._id,
      journey: journeyCase._id,
      checkpoint: cpNorth._id,
      scanType: 'ENTRY',
      timestamp: eightHoursAgo,
      latitude: cpNorth.latitude,
      longitude: cpNorth.longitude,
      scannedBy: staffMember1._id,
    });

    const alertCase = await Alert.create({
      vehicle: vCase._id,
      journey: journeyCase._id,
      alertType: 'EMERGENCY',
      priority: 'CRITICAL',
      description: 'Emergency SOS: Heavy fog and engine failure reported near Ooty Ridge Mountain Pass. 3 passengers stranded.',
      status: 'INVESTIGATING',
      lastKnownCheckpoint: cpOoty._id,
      assignedOfficer: policeOfficer._id,
    });

    // Create Emergency Case assigned to rescue team
    await EmergencyCase.create({
      caseNumber: `CASE-${now.getFullYear()}-0001`,
      vehicle: vCase._id,
      journey: journeyCase._id,
      alert: alertCase._id,
      assignedRescueTeam: rescueLead._id,
      incidentDescription: 'Vehicle broken down on upper ghat curve. Cell signal weak, mountain fog reducing visibility to 15m. Passengers in safe terrain awaiting rescue unit.',
      lastKnownLocation: {
        latitude: cpOoty.latitude + 0.015,
        longitude: cpOoty.longitude - 0.012,
        checkpointName: 'Ooty Ridge Hill Checkpoint (Upper Bend)',
        isGpsExact: true,
        recordedAt: new Date(now.getTime() - 30 * 60 * 1000),
      },
      priority: 'CRITICAL',
      status: 'Rescue In Progress',
      openedBy: policeOfficer._id,
      progressNotes: [
        {
          note: 'Case initiated by Police Dispatch. Alert confirmed with driver family.',
          timestamp: new Date(now.getTime() - 75 * 60 * 1000),
          author: policeOfficer._id,
          statusAtNote: 'Assigned',
        },
        {
          note: 'Rescue Unit Alpha acknowledged and mobilized with towing winch and medical assistance kit.',
          timestamp: new Date(now.getTime() - 40 * 60 * 1000),
          author: rescueLead._id,
          statusAtNote: 'Acknowledged',
        },
        {
          note: 'En-route through sector 4. Approximate ETA 25 minutes.',
          timestamp: new Date(now.getTime() - 10 * 60 * 1000),
          author: rescueLead._id,
          statusAtNote: 'Rescue In Progress',
        },
      ],
    });

    // 4. COMPLETED Journey (MH-12-PQ-7711 entered and exited successfully)
    const journeyCompleted = await Journey.create({
      journeyCode: `JRN-${now.getFullYear()}-0004`,
      vehicle: vCompleted._id,
      entryCheckpoint: cpNorth._id,
      expectedExitCheckpoint: cpSouth._id,
      actualExitCheckpoint: cpSouth._id,
      entryTime: new Date(now.getTime() - 5 * 60 * 60 * 1000),
      expectedReturnTime: new Date(now.getTime() - 1 * 60 * 60 * 1000),
      actualExitTime: new Date(now.getTime() - 1.5 * 60 * 60 * 1000),
      status: 'COMPLETED',
      gpsStatus: 'STOPPED',
      trackingRevoked: true,
      lastRecordedCheckpoint: cpSouth._id,
      lastRecordedTime: new Date(now.getTime() - 1.5 * 60 * 60 * 1000),
      lastKnownLocation: {
        latitude: null,
        longitude: null,
        isGpsExact: false,
        recordedAt: null,
      },
      purposeOfVisit: 'Transit Travel',
      scannedBy: staffMember1._id,
    });

    await Scan.create([
      {
        vehicle: vCompleted._id,
        journey: journeyCompleted._id,
        checkpoint: cpNorth._id,
        scanType: 'ENTRY',
        timestamp: new Date(now.getTime() - 5 * 60 * 60 * 1000),
        latitude: cpNorth.latitude,
        longitude: cpNorth.longitude,
        scannedBy: staffMember1._id,
      },
      {
        vehicle: vCompleted._id,
        journey: journeyCompleted._id,
        checkpoint: cpSouth._id,
        scanType: 'EXIT',
        timestamp: new Date(now.getTime() - 1.5 * 60 * 60 * 1000),
        latitude: cpSouth.latitude,
        longitude: cpSouth.longitude,
        scannedBy: staffMember2._id,
        notes: 'Exit verified cleanly at South Gate',
      },
    ]);

    console.log('----------------------------------------------------');
    console.log('✅ ResQTrack Database Seeded Successfully!');
    console.log('----------------------------------------------------');
    console.log('Sample Accounts for Testing:');
    console.log('1. Police Officer:');
    console.log('   Email:    police@resqtrack.gov');
    console.log('   Password: Password123');
    console.log('2. Checkpoint Staff:');
    console.log('   Email:    staff@resqtrack.gov');
    console.log('   Password: Password123');
    console.log('3. Rescue Team:');
    console.log('   Email:    rescue@resqtrack.gov');
    console.log('   Password: Password123');
    console.log('----------------------------------------------------');
  } catch (err) {
    console.error('[Seed Error]:', err);
  }
};

// If run directly from CLI
if (process.argv[1]?.endsWith('seed.js')) {
  (async () => {
    await connectDB();
    await seedDatabase();
    await closeDB();
    process.exit(0);
  })();
}
