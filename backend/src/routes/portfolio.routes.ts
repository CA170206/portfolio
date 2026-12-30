import { Router, Request, Response } from 'express';
import profileService from '../services/profile.service';
import projectService from '../services/project.service';
import certificateService from '../services/certificate.service';
import experienceService from '../services/experience.service';
import educationService from '../services/education.service';
import skillService from '../services/skill.service';
import socialLinkService from '../services/socialLink.service';

const router = Router();

/**
 * @route   GET /api/portfolio/public
 * @desc    Combined public portfolio endpoint to load all public sections in a single request
 * @access  Public
 */
router.get('/public', async (_req: Request, res: Response): Promise<void> => {
  try {
    const [
      profile,
      projects,
      certificates,
      experience,
      education,
      skills,
      socialLinks,
    ] = await Promise.all([
      profileService.getPublicProfile(),
      projectService.getPublicProjects(),
      certificateService.getPublicCertificates(),
      experienceService.getPublicExperiences(),
      educationService.getPublicEducations(),
      skillService.getPublicSkills(),
      socialLinkService.getPublicSocialLinks(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        profile,
        projects,
        certificates,
        experience,
        education,
        skills,
        socialLinks,
      },
    });
  } catch {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch portfolio data',
    });
  }
});

export default router;
